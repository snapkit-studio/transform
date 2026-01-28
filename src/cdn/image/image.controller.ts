import { ResourceResponseBuilder } from '@/common/responses/resource-response.builder';
import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';
import { ResourceProcessingOrchestrator } from '@/common/services/resource-processing-orchestrator.service';
import type { ResourceProcessingContext } from '@/common/types/resource-processing.types';
import { ResourceType } from '@/config/resource-limits.config';
import { ImageTransformQuery } from '@/libs/types/image-transform.types';
import { LoggerService } from '@/logger/logger.service';
import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { ImageService } from './image.service';
import { TransformParser } from './libs/parsers/transform-parser';
import { TransformValidator } from './libs/validators/transform-validator';

@Controller('cdn/v1/:storageType/image')
export class ImageController {
  constructor(
    private readonly imageService: ImageService,
    private readonly parser: TransformParser,
    private readonly validator: TransformValidator,
    private readonly responseBuilder: ResourceResponseBuilder,
    private readonly errorHandler: ErrorHandlerService,
    private readonly perfMonitor: PerformanceMonitorService,
    private readonly logger: LoggerService,
    private readonly orchestrator: ResourceProcessingOrchestrator,
  ) {}

  @Get('*')
  @ApiOperation({ summary: '이미지 변환 처리' })
  @ApiQuery({
    name: 'url',
    required: false,
    description: 'CloudFront 이미지 URL (경로 대신 사용 가능)',
    example: 'https://cdn.cloudfront.net/example-org/image.jpg',
  })
  @ApiQuery({
    name: 'transform',
    required: false,
    description:
      '이미지 변환 파라미터 (콤마 구분, key:value 형식)\n\n' +
      '기본 파라미터:\n' +
      '- w:너비 (예: w:800)\n' +
      '- h:높이 (예: h:600)\n' +
      '- fit:리사이즈방식 (contain, cover, fill, inside, outside)\n\n' +
      '고급 크롭 파라미터 (NEW):\n' +
      '- ar:종횡비 (하이픈 구분, 예: ar:16-9, ar:1-1, ar:4-3)\n' +
      '- c:크롭모드 (fill=채우기, limit=제한)\n' +
      '  * c:fill - 영역 완전 채움, 업스케일 200% 제한, Lanczos3 품질\n' +
      '  * c:limit - 원본 비율 유지, 초과 시만 축소, 업스케일 절대 금지\n' +
      '- g:크롭위치 (center, north, south, east, west) - c:fill과 함께 사용\n\n' +
      '기타 파라미터:\n' +
      '- format:출력포맷 (jpeg, png, webp, avif)\n' +
      '- quality:품질 (1-100)\n' +
      '- dpr:DPR (1.0-4.0)\n' +
      '- rotation:회전 (예: rotation:90)\n' +
      '- blur:블러 (예: blur:5)\n' +
      '- grayscale, flip, flop\n' +
      '- extract:영역추출 (x-y-width-height, 예: extract:10-20-100-200)\n\n' +
      '우선순위 규칙:\n' +
      '- c > fit (둘 다 지정 시 c 적용, fit 무시)\n' +
      '- ar + h 지정 시 ar 우선 (h 무시, ar로 계산된 높이 사용)',
    example: 'w:800,ar:16-9,c:fill,g:center,format:webp,dpr:2,quality:90',
  })
  @ApiResponse({
    status: 200,
    description: '이미지 변환 완료',
  })
  async transformImage(
    @CdnParams() cdnParams: CdnParams,
    @Query() query: ImageTransformQuery,
    @Req() request: FastifyRequest,
    @Res() res: FastifyReply,
  ) {
    const { storageType, filePath } = cdnParams;

    // URL 파라미터가 있으면 레거시 방식으로 처리
    if (query.url) {
      return this.handleUrlBasedRequest(request, query, res);
    }

    // 변환 파라미터 파싱 및 검증
    const transformParams = this.parser.parse(query);
    this.validator.validate(transformParams);

    // 타이머 시작
    const timer = this.perfMonitor.startTimer();

    const hasTransform = Object.values(transformParams).some(
      (value) => value !== undefined && value !== false,
    );

    // Accept 헤더를 transformParams에 추가 (auto format 결정용)
    const acceptHeader = request.headers['accept'];

    // ResourceProcessingContext 생성
    const context: ResourceProcessingContext = {
      request,
      response: res,
      storageType,
      filePath,
      resourceType: 'image',
      resourceTypeEnum: ResourceType.IMAGE,
      transformParams: {
        ...transformParams,
        _acceptHeader: acceptHeader,
      } as typeof transformParams & { _acceptHeader?: string },
      hasTransform,
      timer,
    };

    // Orchestrator를 통해 리소스 처리
    await this.orchestrator.processResource(context, this.imageService);
  }

  /**
   * URL 파라미터 기반 요청 처리 (레거시 지원)
   * CloudFront URL에서 이미지를 가져와 변환
   */
  private async handleUrlBasedRequest(
    request: FastifyRequest,
    query: ImageTransformQuery,
    res: FastifyReply,
  ) {
    const timer = this.perfMonitor.startTimer();

    this.logger.log('URL 파라미터 감지, 레거시 방식으로 처리', {
      context: 'ImageController.handleUrlBasedRequest',
      url: query.url,
    });

    try {
      // URL에서 이미지 가져오기
      const image = await this.imageService.getImageFromUrl(query.url!);

      if (!image) {
        res.status(404).send('URL에서 이미지를 가져올 수 없습니다');
        return;
      }

      const imageKey = query.url!;
      const fetchDuration = timer.getDuration();

      try {
        // 변환 파라미터 파싱 및 검증
        const transformParams = this.parser.parse(query);
        this.validator.validate(transformParams);

        // 이미지 변환 처리
        const transformTimer = this.perfMonitor.startTimer();
        const result = await this.imageService.transformImage(
          request,
          image,
          transformParams,
        );
        const transformDuration = transformTimer.getDuration();

        // 장시간 처리 감지
        if (this.perfMonitor.checkSlowProcessing(timer)) {
          this.errorHandler.capturePerformanceWarning({
            component: 'image-service',
            totalDuration: timer.getDuration(),
            fetchDuration,
            transformDuration,
            resourceKey: imageKey,
            format: transformParams.format,
            resourceSize: image.buffer.length,
          });
        }

        // 응답 전송
        this.responseBuilder.send(
          res,
          result,
          imageKey,
          transformParams.disposition,
        );
      } catch (error: unknown) {
        this.logger.error('URL 기반 이미지 처리 오류', {
          context: 'ImageController.handleUrlBasedRequest',
          error: error instanceof Error ? error : new Error(String(error)),
        });

        const transformParams = this.parser.parse(query);

        // Sentry에 에러 보고
        this.errorHandler.captureException(error, {
          component: 'image-service',
          errorType: 'transform-error',
          tags: {
            format: transformParams.format || 'original',
            source: 'url-based',
          },
          extra: {
            uri: request.url,
            transformParams,
            totalDuration: timer.getDuration(),
            fetchDuration,
            imageKey,
            imageSize: image.buffer.length,
          },
        });

        // 변환 실패 시 원본 이미지 반환 (fallback)
        this.errorHandler.sendFallbackResponse(res, image.buffer);
      }
    } catch (error) {
      // 타임아웃 에러 체크
      if (this.errorHandler.isTimeoutError(error)) {
        this.logger.warn('URL 기반 요청 타임아웃, 재시도', {
          context: 'ImageController.handleUrlBasedRequest',
          error: error instanceof Error ? error.message : String(error),
          totalDuration: timer.getDuration(),
        });

        // Sentry에 warning 수준으로 보고
        this.errorHandler.captureException(error, {
          component: 'image-service',
          errorType: 'timeout-fallback',
          tags: {
            fallback_reason: 'timeout',
            resource_type: 'image',
            source: 'url-based',
          },
          extra: {
            uri: request.url,
            query,
            totalDuration: timer.getDuration(),
          },
        });

        try {
          // 원본 이미지 가져오기 재시도
          const image = await this.imageService.getImageFromUrl(query.url!);

          if (!image) {
            res.status(404).send('Image not found');
            return;
          }

          const transformParams = this.parser.parse(query);

          // ResourceResponseBuilder를 통해 원본 반환
          this.responseBuilder.send(
            res,
            {
              buffer: image.buffer,
              contentType: image.contentType,
              isOriginal: true,
              failureReason: 'timeout',
            },
            query.url!,
            transformParams.disposition,
          );
          return;
        } catch (fallbackError) {
          this.logger.error('URL 기반 Fallback 실패', {
            context: 'ImageController.handleUrlBasedRequest',
            error:
              fallbackError instanceof Error
                ? fallbackError
                : new Error(String(fallbackError)),
          });
          this.errorHandler.sendErrorResponse(res, fallbackError, 'Image');
          return;
        }
      }

      // Sentry에 에러 보고
      this.errorHandler.captureException(error, {
        component: 'image-service',
        errorType: 'request-error',
        tags: {
          source: 'url-based',
        },
        extra: {
          uri: request.url,
          query,
          totalDuration: timer.getDuration(),
        },
      });

      // HTTP 에러 응답 전송
      this.errorHandler.sendErrorResponse(res, error, 'Image');
    }
  }
}

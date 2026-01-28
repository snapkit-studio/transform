import { ResourceResponseBuilder } from '@/common/responses/resource-response.builder';
import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';
import {
  formatFileSize,
  RESOURCE_LIMITS,
} from '@/config/resource-limits.config';
import { ImageTransformQuery } from '@/libs/types/image-transform.types';
import { LoggerService } from '@/logger/logger.service';
import {
  BadRequestException,
  Controller,
  Get,
  Param,
  PayloadTooLargeException,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { fileTypeFromBuffer } from 'file-type';
import { ImageService } from '../image/image.service';
import { TransformParser } from '../image/libs/parsers/transform-parser';
import { TransformValidator } from '../image/libs/validators/transform-validator';

/**
 * URL 기반 리소스 변환 컨트롤러
 *
 * 라우트: /cdn/v1/{storageType}/external?url={외부URL}&transform={params}
 *
 * 외부 URL에서 파일을 가져와서 확장자 및 파일 내용(magic number)으로
 * 리소스 타입을 자동 판단하고 변환합니다.
 */
@ApiTags('URL Transform')
@Controller('cdn/v1/:storageType/external')
export class UrlTransformController {
  constructor(
    private readonly imageService: ImageService,
    private readonly parser: TransformParser,
    private readonly validator: TransformValidator,
    private readonly responseBuilder: ResourceResponseBuilder,
    private readonly errorHandler: ErrorHandlerService,
    private readonly perfMonitor: PerformanceMonitorService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * URL 기반 리소스 변환 처리
   *
   * 사용 예시:
   * - GET /cdn/v1/default/external?url=https://example.com/photo.jpg&transform=w:800,format:webp
   * - GET /cdn/v1/custom/external?url=https://slack.com/avatar.png&transform=format:avif
   */
  @Get()
  @ApiOperation({
    summary: 'URL 기반 리소스 변환',
    description:
      '외부 URL에서 파일을 가져와 변환합니다. ' +
      '파일 확장자 및 내용을 분석하여 리소스 타입을 자동 판단합니다.',
  })
  @ApiParam({
    name: 'storageType',
    description: '스토리지 타입',
    example: 'default',
  })
  @ApiQuery({
    name: 'url',
    required: true,
    description: '변환할 파일의 외부 URL',
    example: 'https://example.com/images/photo.jpg',
  })
  @ApiQuery({
    name: 'transform',
    required: false,
    description:
      '이미지 변환 파라미터 (콤마 구분, key:value 형식)\n\n' +
      '- w:너비, h:높이\n' +
      '- format:출력포맷 (jpeg, png, webp, avif, auto)\n' +
      '- quality:품질 (1-100)\n' +
      '- dpr:DPR (1.0-4.0)\n' +
      '- ar:종횡비 (예: ar:16-9)\n' +
      '- c:크롭모드 (fill, limit)\n' +
      '- g:크롭위치 (center, north, south, east, west)',
    example: 'w:800,format:webp,quality:85',
  })
  @ApiResponse({ status: 200, description: '변환 완료' })
  @ApiResponse({ status: 400, description: 'url 파라미터 누락' })
  @ApiResponse({ status: 404, description: 'URL에서 파일을 가져올 수 없음' })
  async transformFromUrl(
    @Req() request: FastifyRequest,
    @Param('storageType') storageType: string,
    @Query() query: ImageTransformQuery & { url?: string },
    @Res() res: FastifyReply,
  ) {
    // url 파라미터 필수 검증
    if (!query.url) {
      throw new BadRequestException(
        'url 파라미터가 필요합니다. 예: ?url=https://example.com/image.jpg',
      );
    }

    const timer = this.perfMonitor.startTimer();

    this.logger.log('URL 기반 변환 요청', {
      context: 'UrlTransformController.transformFromUrl',
      storageType,
      url: query.url,
      transform: query.transform,
    });

    try {
      // 외부 URL에서 파일 가져오기
      const fileData = await this.fetchFromUrl(query.url);

      if (!fileData) {
        res.status(404).send('URL에서 파일을 가져올 수 없습니다');
        return;
      }

      const { buffer, contentType } = fileData;
      const fetchDuration = timer.getDuration();

      // 리소스 타입 판단 (확장자 + magic number)
      const resourceType = await this.detectResourceType(
        query.url,
        buffer,
        contentType,
      );

      this.logger.log('리소스 타입 감지 완료', {
        context: 'UrlTransformController.transformFromUrl',
        resourceType,
        contentType,
        bufferSize: buffer.length,
      });

      // 이미지인 경우만 변환 처리
      if (resourceType === 'image') {
        await this.handleImageTransform(
          request,
          res,
          buffer,
          contentType,
          query,
          query.url,
          fetchDuration,
          timer,
        );
      } else {
        // 이미지가 아닌 경우 원본 반환
        this.logger.log('이미지가 아닌 리소스, 원본 반환', {
          resourceType,
          contentType,
        });
        res.type(contentType);
        res.header('Cache-Control', 'public, max-age=31536000, immutable');
        res.send(buffer);
      }
    } catch (error) {
      this.logger.error('URL 기반 변환 실패', {
        context: 'UrlTransformController.transformFromUrl',
        error: error instanceof Error ? error.message : String(error),
        url: query.url,
      });

      this.errorHandler.captureException(error, {
        component: 'url-transform-controller',
        errorType: 'request-error',
        extra: {
          storageType,
          url: query.url,
          totalDuration: timer.getDuration(),
        },
      });

      this.errorHandler.sendErrorResponse(res, error, 'Resource');
    }
  }

  /**
   * 외부 URL에서 파일 가져오기
   * 파일 크기 제한: 이미지 50MB
   */
  private async fetchFromUrl(
    url: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    const maxSize = RESOURCE_LIMITS.IMAGE.DEFAULT_MAX_SIZE; // 50MB

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Transform-CDN/1.0',
        },
      });

      if (!response.ok) {
        this.logger.warn('URL fetch 실패', {
          url,
          status: response.status,
          statusText: response.statusText,
        });
        return null;
      }

      // Content-Length 헤더로 먼저 크기 확인
      const contentLength = response.headers.get('content-length');
      if (contentLength) {
        const size = parseInt(contentLength, 10);
        if (size > maxSize) {
          this.logger.warn('URL 파일 크기 초과 (Content-Length)', {
            url,
            size: formatFileSize(size),
            maxSize: formatFileSize(maxSize),
          });
          throw new PayloadTooLargeException(
            `파일 크기가 너무 큽니다. 최대 ${formatFileSize(maxSize)} (현재: ${formatFileSize(size)})`,
          );
        }
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // 실제 버퍼 크기 확인 (Content-Length가 없는 경우)
      if (buffer.length > maxSize) {
        this.logger.warn('URL 파일 크기 초과 (Buffer)', {
          url,
          size: formatFileSize(buffer.length),
          maxSize: formatFileSize(maxSize),
        });
        throw new PayloadTooLargeException(
          `파일 크기가 너무 큽니다. 최대 ${formatFileSize(maxSize)} (현재: ${formatFileSize(buffer.length)})`,
        );
      }

      const contentType =
        response.headers.get('content-type') || 'application/octet-stream';

      this.logger.log('URL fetch 성공', {
        url,
        size: formatFileSize(buffer.length),
        contentType,
      });

      return { buffer, contentType };
    } catch (error) {
      // PayloadTooLargeException은 그대로 전파
      if (error instanceof PayloadTooLargeException) {
        throw error;
      }

      this.logger.error('URL fetch 에러', {
        url,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * 리소스 타입 감지 (확장자 + magic number + Content-Type)
   */
  private async detectResourceType(
    url: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<string> {
    // 1. URL 확장자에서 추론
    const urlPath = new URL(url).pathname;
    const ext = urlPath.split('.').pop()?.toLowerCase();
    const extensionType = this.getResourceTypeFromExtension(ext);

    if (extensionType) {
      return extensionType;
    }

    // 2. Magic number (file-type 라이브러리)로 감지
    const fileTypeResult = await fileTypeFromBuffer(buffer);
    if (fileTypeResult) {
      const mimeType = fileTypeResult.mime;
      const magicType = this.getResourceTypeFromMime(mimeType);
      if (magicType) {
        return magicType;
      }
    }

    // 3. Content-Type 헤더에서 추론
    const headerType = this.getResourceTypeFromMime(contentType);
    if (headerType) {
      return headerType;
    }

    return 'unknown';
  }

  /**
   * 확장자로 리소스 타입 판단
   */
  private getResourceTypeFromExtension(ext?: string): string | null {
    if (!ext) return null;

    const imageExts = [
      'jpg',
      'jpeg',
      'png',
      'gif',
      'webp',
      'avif',
      'svg',
      'bmp',
      'ico',
      'tiff',
      'tif',
    ];
    const videoExts = ['mp4', 'webm', 'avi', 'mov', 'mkv', 'flv', 'wmv', 'm4v'];
    const audioExts = [
      'mp3',
      'wav',
      'ogg',
      'flac',
      'm4a',
      'aac',
      'wma',
      'opus',
    ];
    const documentExts = [
      'pdf',
      'doc',
      'docx',
      'xls',
      'xlsx',
      'ppt',
      'pptx',
      'txt',
    ];
    const fontExts = ['woff', 'woff2', 'ttf', 'otf', 'eot'];

    if (imageExts.includes(ext)) return 'image';
    if (videoExts.includes(ext)) return 'video';
    if (audioExts.includes(ext)) return 'audio';
    if (documentExts.includes(ext)) return 'document';
    if (fontExts.includes(ext)) return 'font';

    return null;
  }

  /**
   * MIME 타입으로 리소스 타입 판단
   */
  private getResourceTypeFromMime(mime: string): string | null {
    if (mime.startsWith('image/')) return 'image';
    if (mime.startsWith('video/')) return 'video';
    if (mime.startsWith('audio/')) return 'audio';
    if (
      mime.startsWith('application/pdf') ||
      mime.includes('document') ||
      mime.includes('word') ||
      mime.includes('excel') ||
      mime.includes('powerpoint')
    ) {
      return 'document';
    }
    if (mime.startsWith('font/') || mime.includes('font')) return 'font';

    return null;
  }

  /**
   * 이미지 변환 처리
   */
  private async handleImageTransform(
    request: FastifyRequest,
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: ImageTransformQuery,
    imageKey: string,
    fetchDuration: number,
    timer: ReturnType<PerformanceMonitorService['startTimer']>,
  ): Promise<void> {
    try {
      // 변환 파라미터 파싱 및 검증
      const transformParams = this.parser.parse(query);
      this.validator.validate(transformParams);

      // 이미지 변환 처리
      const transformTimer = this.perfMonitor.startTimer();
      const result = await this.imageService.transformImage(
        request,
        { buffer, contentType },
        transformParams,
      );
      const transformDuration = transformTimer.getDuration();

      // 장시간 처리 감지
      if (this.perfMonitor.checkSlowProcessing(timer)) {
        this.errorHandler.capturePerformanceWarning({
          component: 'url-transform-controller',
          totalDuration: timer.getDuration(),
          fetchDuration,
          transformDuration,
          resourceKey: imageKey,
          format: transformParams.format,
          resourceSize: buffer.length,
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
      this.logger.error('이미지 변환 실패, 원본 반환', {
        context: 'UrlTransformController.handleImageTransform',
        error: error instanceof Error ? error.message : String(error),
      });

      // 변환 실패 시 원본 이미지 반환
      this.errorHandler.sendFallbackResponse(res, buffer);
    }
  }
}

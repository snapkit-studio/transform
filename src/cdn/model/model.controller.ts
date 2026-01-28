import { ErrorHandlerService } from '@/common/services/error-handler';
import { PathResolverService } from '@/common/services/path-resolver';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';
import { ResourceType } from '@/common/types/cdn.types';
import {
  getOriginalReturnReason,
  isTransformableInCurrentEnv,
} from '@/common/utils/environment.util';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { ModelTransformParser } from './libs/parsers/model-transform-parser';
import { ModelService } from './model.service';
import { ModelTransformQuery } from './types/model-transform.types';

/**
 * Model Controller
 * 3D 모델 파일 처리 엔드포인트
 *
 * Stage 1: 기본 구조 및 포맷 변환
 * - GLB/GLTF 포맷: ?format=gltf 또는 ?format=glb
 * - OBJ → GLTF 변환: ?format=gltf
 * - 최적화: ?optimize
 * - 압축: ?compress
 * - 품질: ?quality=85
 *
 * 파일 크기 제한: 50MB (권장)
 */
@Controller('cdn/v1/model')
export class ModelController {
  private readonly logger = new Logger(ModelController.name);

  constructor(
    private readonly modelService: ModelService,
    private readonly parser: ModelTransformParser,
    private readonly pathResolver: PathResolverService,
    private readonly errorHandler: ErrorHandlerService,
    private readonly perfMonitor: PerformanceMonitorService,
  ) {}

  @Get('*')
  @ApiOperation({ summary: '3D 모델 파일 처리' })
  @ApiResponse({ status: 200, description: '3D 모델 파일 반환' })
  @ApiQuery({
    name: 'format',
    required: false,
    description: '출력 포맷 (gltf, glb, obj, usdz, auto)',
  })
  @ApiQuery({
    name: 'optimize',
    required: false,
    description: '모델 최적화 활성화',
  })
  @ApiQuery({
    name: 'compress',
    required: false,
    description: 'Draco 압축 활성화 (GLTF/GLB만)',
  })
  @ApiQuery({
    name: 'quality',
    required: false,
    description: '압축 품질 (1-100)',
  })
  @ApiQuery({
    name: 'decimation',
    required: false,
    description: '폴리곤 감소율 (0.0-1.0)',
  })
  @ApiQuery({
    name: 'textureSize',
    required: false,
    description: '텍스처 최대 크기 (픽셀)',
  })
  @ApiQuery({
    name: 'textureFormat',
    required: false,
    description: '텍스처 포맷 (png, jpg, webp, basis, ktx2)',
  })
  @ApiQuery({
    name: 'textureQuality',
    required: false,
    description: '텍스처 품질 (1-100)',
  })
  @ApiQuery({
    name: 'scale',
    required: false,
    description: '스케일 배율',
  })
  @ApiQuery({
    name: 'center',
    required: false,
    description: '모델 중심 정렬',
  })
  async processModel(
    @Req() request: FastifyRequest,
    @Query() query: ModelTransformQuery,
    @Res() res: FastifyReply,
  ) {
    // 환경별 변환 가능 여부 체크
    if (!isTransformableInCurrentEnv(ResourceType.MODEL)) {
      this.logger.log('프로덕션 환경: 원본 3D 모델 반환', {
        context: 'ModelController',
        url: request.url,
        reason: getOriginalReturnReason(),
      });

      try {
        const modelKey = this.pathResolver.extractS3KeyFromCdnRequest(
          request,
          'model',
        );
        const originalModel =
          await this.modelService.getOriginalModel(modelKey);

        if (!originalModel) {
          res.status(404).send('3D Model not found');
          return;
        }

        // 원본 반환 헤더 추가
        res.header('X-Transform-Original', 'true');
        res.header('X-Transform-Reason', getOriginalReturnReason());
        res.header('Content-Type', originalModel.contentType);
        res.header('Cache-Control', 'public, max-age=31536000, immutable');

        res.send(originalModel.buffer);
        return;
      } catch (error) {
        this.errorHandler.sendErrorResponse(res, error, 'Model');
        return;
      }
    }

    const timer = this.perfMonitor.startTimer();

    try {
      // URL 파싱
      const modelKey = this.pathResolver.extractS3KeyFromCdnRequest(
        request,
        'model',
      );

      // 원본 파일 확장자 추출
      const originalFormat = this.extractFormatFromKey(modelKey);

      // 변환 파라미터 파싱
      const transformParams = this.parser.parse(query);

      // 원본 3D 모델 가져오기
      const fetchTimer = this.perfMonitor.startTimer();
      const originalModel = await this.modelService.getOriginalModel(modelKey);
      const fetchDuration = fetchTimer.getDuration();

      if (!originalModel) {
        res.status(404).send('3D Model not found');
        return;
      }

      // 3D 모델 변환 처리
      const transformTimer = this.perfMonitor.startTimer();
      const model = await this.modelService.transformModel(
        originalModel.buffer,
        originalFormat,
        transformParams,
      );
      const transformDuration = transformTimer.getDuration();

      // 성능 메트릭 로깅
      const metrics = this.perfMonitor.getPerformanceMetrics(
        timer,
        fetchDuration,
        transformDuration,
        modelKey,
        model.buffer.length,
      );
      this.perfMonitor.logPerformanceMetrics(metrics);

      res.header('Cache-Control', 'public, max-age=2592000, immutable');
      res.header('Content-Type', model.contentType);
      res.header('Content-Length', model.buffer.length.toString());

      res.send(model.buffer);
    } catch (error) {
      // Sentry에 에러 보고
      this.errorHandler.captureException(error, {
        component: 'model-service',
        errorType: 'request-error',
        extra: {
          uri: request.url,
          totalDuration: timer.getDuration(),
        },
      });

      // HTTP 에러 응답 전송
      this.errorHandler.sendErrorResponse(res, error, 'Model');
    }
  }

  /**
   * 파일 키에서 포맷 추출
   */
  private extractFormatFromKey(key: string): string {
    const extension = key.split('.').pop()?.toLowerCase();
    return extension || 'glb';
  }
}

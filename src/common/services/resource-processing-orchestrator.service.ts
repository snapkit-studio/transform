import { canOptimizeWithPreProcess } from '@/cdn/image/libs/utils/size-estimator.util';
import { classifyTransformParams } from '@/cdn/image/libs/utils/transform-classifier.util';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import { ResourceResponseBuilder } from '@/common/responses/resource-response.builder';
import { ErrorHandlerService } from '@/common/services/error-handler';
import { BufferingTierStrategy } from '@/common/strategies/buffering-tier.strategy';
import { FFmpegStreamingTierStrategy } from '@/common/strategies/ffmpeg-streaming-tier.strategy';
import { RedirectTierStrategy } from '@/common/strategies/redirect-tier.strategy';
import { StreamingIgnoreTransformTierStrategy } from '@/common/strategies/streaming-ignore-transform-tier.strategy';
import { StreamingTierStrategy } from '@/common/strategies/streaming-tier.strategy';
import { StreamingTransformTierStrategy } from '@/common/strategies/streaming-transform-tier.strategy';
import { ResourceType } from '@/common/types/cdn.types';
import type {
  ProcessingResult,
  ResourceProcessingContext,
  TierDecision,
} from '@/common/types/resource-processing.types';
import {
  getOriginalReturnReason,
  isTransformableInCurrentEnv,
} from '@/common/utils/environment.util';
import { buildS3Key } from '@/common/utils/s3-key.util';
import {
  RESOURCE_FILE_SIZE_THRESHOLDS,
  RESOURCE_LIMITS,
} from '@/config/resource-limits.config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import type { ImageTransformParams } from '@/libs/types/image-transform.types';
import { Injectable, Logger } from '@nestjs/common';

/**
 * ResourceProcessingOrchestrator
 * 리소스 처리 전체 흐름을 조율하는 오케스트레이터
 * - 프로덕션 환경 체크
 * - 파일 크기 확인 및 Tier 선택
 * - 적절한 TierStrategy 실행
 */
@Injectable()
export class ResourceProcessingOrchestrator {
  private readonly logger = new Logger(ResourceProcessingOrchestrator.name);

  // Tier 전략들
  private readonly tierStrategies: Array<
    | RedirectTierStrategy
    | StreamingTierStrategy
    | StreamingTransformTierStrategy
    | StreamingIgnoreTransformTierStrategy
    | FFmpegStreamingTierStrategy
    | BufferingTierStrategy
  >;

  // FFmpegStreamingTierStrategy 인스턴스 (직접 생성)
  private readonly ffmpegStreamingTier: FFmpegStreamingTierStrategy;

  constructor(
    private readonly s3Service: S3Service,
    private readonly errorHandler: ErrorHandlerService,
    private readonly responseBuilder: ResourceResponseBuilder,
    private readonly redirectTier: RedirectTierStrategy,
    private readonly streamingTier: StreamingTierStrategy,
    private readonly streamingTransformTier: StreamingTransformTierStrategy,
    private readonly streamingIgnoreTransformTier: StreamingIgnoreTransformTierStrategy,
    private readonly bufferingTier: BufferingTierStrategy,
  ) {
    // FFmpegStreamingTierStrategy는 NestJS DI에서 Optional 주입이 안 되므로 직접 생성
    // (ErrorHandlerService만 의존하므로 직접 생성 가능)
    this.ffmpegStreamingTier = new FFmpegStreamingTierStrategy(
      this.errorHandler,
    );

    // Tier 우선순위 순서대로 배치
    // Redirect → Streaming Transform → FFmpeg Streaming → Streaming → Buffering
    this.tierStrategies = [
      this.redirectTier,
      this.streamingTransformTier,
      this.ffmpegStreamingTier,
      this.streamingTier,
      this.streamingIgnoreTransformTier,
      this.bufferingTier,
    ];
  }

  /**
   * 리소스 처리 메인 메서드
   * @param context 리소스 처리 컨텍스트
   * @param resourceService 리소스 서비스
   * @returns 처리 결과
   */
  async processResource(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult> {
    const { response: res, resourceType } = context;

    try {
      // 1. 프로덕션 환경 체크 (변환 불가능하면 원본 반환)
      const productionHandled = await this.handleProductionEnvironment(
        context,
        resourceService,
      );
      if (productionHandled.sent) {
        return productionHandled;
      }

      // 2. 크레딧 소진 체크 (크레딧 소진 시 원본 반환)
      const creditHandled = await this.handleCreditExhaustion(
        context,
        resourceService,
      );
      if (creditHandled.sent) {
        return creditHandled;
      }

      // 3. 파일 크기 확인 및 Tier 선택
      const tierDecision = await this.selectTier(context);

      // 4. tierDecision을 context에 설정 (전략에서 사용)
      context.tierDecision = tierDecision;

      // 5. 선택된 Tier 전략 실행
      for (const strategy of this.tierStrategies) {
        if (strategy.canHandle(tierDecision)) {
          this.logger.log('전략 실행', {
            context: 'ResourceProcessingOrchestrator.processResource',
            strategy: strategy.constructor.name,
            tier: tierDecision.tier,
          });
          return await strategy.execute(context, resourceService);
        }
      }

      // 도달하면 안되는 코드 (모든 경우가 위에서 처리되어야 함)
      throw new Error(`No strategy found for tier: ${tierDecision.tier}`);
    } catch (error) {
      // S3 키 계산 (에러 로깅용)
      const s3Key = buildS3Key(context.storageType, context.filePath);

      // 에러 로깅 (S3 키 포함)
      this.logger.error('리소스 처리 중 에러 발생', {
        context: 'ResourceProcessingOrchestrator.processResource',
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        filePath: context.filePath,
        s3Key,
        storageType: context.storageType,
        resourceType,
      });

      // Sentry에 에러 보고 (S3 키 포함)
      this.errorHandler.captureException(error, {
        component: 'resource-processing-orchestrator',
        errorType: this.errorHandler.isS3NotFoundError(error)
          ? 'not-found'
          : 'processing-error',
        tags: {
          resource_type: resourceType,
          storage_type: context.storageType,
        },
        extra: {
          filePath: context.filePath,
          s3Key,
        },
      });

      // 에러가 발생했고 아직 응답을 보내지 않았다면 에러 응답 전송
      if (!res.sent) {
        this.errorHandler.sendErrorResponse(
          res,
          error,
          resourceType.charAt(0).toUpperCase() + resourceType.slice(1),
        );
      }

      return { success: false, sent: true };
    }
  }

  /**
   * 프로덕션 환경 체크 및 원본 반환
   * 변환이 불가능한 환경이면 원본을 그대로 반환
   */
  private async handleProductionEnvironment(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult> {
    const { response: res, storageType, filePath, resourceType } = context;

    // 리소스 타입별 변환 가능 여부 확인
    const resourceTypeMapping: Record<string, ResourceType> = {
      image: ResourceType.IMAGE,
      audio: ResourceType.AUDIO,
      video: ResourceType.VIDEO,
      font: ResourceType.FONT,
      icon: ResourceType.IMAGE, // Icon은 IMAGE 타입으로 처리
      lottie: ResourceType.LOTTIE,
      markdown: ResourceType.DOCUMENT, // Markdown은 DOCUMENT 타입으로 처리
      spreadsheet: ResourceType.SPREADSHEET,
    };

    const mappedResourceType = resourceTypeMapping[resourceType.toLowerCase()];

    if (
      !mappedResourceType ||
      !isTransformableInCurrentEnv(mappedResourceType)
    ) {
      this.logger.log(`프로덕션 환경: 원본 ${resourceType} 반환`, {
        context: 'ResourceProcessingOrchestrator.handleProductionEnvironment',
        filePath,
        reason: getOriginalReturnReason(),
      });

      try {
        const originalResource = await resourceService.getOriginalResource(
          storageType,
          filePath,
        );

        if (!originalResource) {
          res.status(404).send(`${resourceType} not found`);
          return { success: false, sent: true };
        }

        // ResponseBuilder를 통해 원본 응답 전송
        this.responseBuilder.sendOriginal(
          res,
          originalResource,
          filePath,
          getOriginalReturnReason(),
        );

        return { success: true, sent: true };
      } catch (error) {
        this.errorHandler.sendErrorResponse(
          res,
          error,
          resourceType.charAt(0).toUpperCase() + resourceType.slice(1),
        );
        return { success: false, sent: true };
      }
    }

    // 변환 가능한 환경이면 처리를 계속 진행
    return { success: true, sent: false };
  }

  /**
   * 크레딧 소진 체크 및 원본 반환
   * 무료 사용자의 크레딧이 소진된 경우 원본을 그대로 반환
   */
  private async handleCreditExhaustion(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult> {
    const { response: res, storageType, filePath, resourceType } = context;

    // 크레딧 소진 체크
    if (context.creditExhausted) {
      this.logger.log(`크레딧 소진: 원본 ${resourceType} 반환`, {
        context: 'ResourceProcessingOrchestrator.handleCreditExhaustion',
        filePath,
      });

      try {
        const originalResource = await resourceService.getOriginalResource(
          storageType,
          filePath,
        );

        if (!originalResource) {
          res.status(404).send(`${resourceType} not found`);
          return { success: false, sent: true };
        }

        // ResponseBuilder를 통해 원본 응답 전송
        // reason='credit-exhausted'로 설정하여 적절한 헤더 전송
        this.responseBuilder.sendOriginal(
          res,
          originalResource,
          filePath,
          'credit-exhausted',
        );

        return { success: true, sent: true };
      } catch (error) {
        this.errorHandler.sendErrorResponse(
          res,
          error,
          resourceType.charAt(0).toUpperCase() + resourceType.slice(1),
        );
        return { success: false, sent: true };
      }
    }

    // 크레딧 정상, 처리 계속 진행
    return { success: true, sent: false };
  }

  /**
   * 파일 크기 확인 및 Tier 선택
   */
  private async selectTier(
    context: ResourceProcessingContext,
  ): Promise<TierDecision> {
    const { storageType, filePath, resourceTypeEnum, hasTransform } = context;

    // S3 키 생성
    const s3Key = buildS3Key(storageType, filePath);

    // 파일 크기 사전 확인 (HeadObject로 메타데이터 조회)
    let fileSize = 0;
    try {
      const credentials = this.s3Service.getCredentialsForResource(storageType);
      const metadata = await this.s3Service.getObjectMetadata(
        credentials,
        s3Key,
      );
      fileSize = metadata.ContentLength || 0;

      this.logger.log('파일 크기 확인 완료', {
        context: 'ResourceProcessingOrchestrator.selectTier',
        s3Key,
        fileSize: `${(fileSize / 1024 / 1024).toFixed(2)}MB`,
      });
    } catch (error) {
      this.logger.warn('파일 크기 확인 실패, 기본 처리로 진행', {
        context: 'ResourceProcessingOrchestrator.selectTier',
        error: error instanceof Error ? error.message : String(error),
      });
    }

    // 리소스별 임계값 가져오기
    const thresholds =
      RESOURCE_FILE_SIZE_THRESHOLDS[
        resourceTypeEnum as keyof typeof RESOURCE_FILE_SIZE_THRESHOLDS
      ];
    if (!thresholds) {
      throw new Error(
        `No thresholds found for resource type enum: ${resourceTypeEnum}`,
      );
    }

    const streamThreshold = thresholds.BUFFER_TO_STREAM;
    const redirectThreshold = thresholds.STREAM_TO_REDIRECT;

    // Tier 선택 로직
    // Tier 3: REDIRECT (초대용량)
    if (fileSize >= redirectThreshold) {
      return {
        tier: 'redirect',
        fileSize,
        streamThreshold,
        redirectThreshold,
        reason: 'large-file',
      };
    }

    // Tier 2 계열: 중대용량 파일 처리
    if (fileSize >= streamThreshold) {
      // 변환 요청이 없는 경우 → 원본 스트리밍
      if (!hasTransform) {
        return {
          tier: 'streaming',
          fileSize,
          streamThreshold,
          redirectThreshold,
          reason: 'large-file-no-transform',
        };
      }

      // 이미지인 경우에만 스트리밍 변환 분류 적용
      if (resourceTypeEnum === (ResourceType.IMAGE as string)) {
        const transformParams = context.transformParams as ImageTransformParams;
        const classification = classifyTransformParams(transformParams);

        // =====================================================
        // [NEW] Optimistic Pre-Process 최적화 체크
        // 선처리(리사이징/추출) 후 예상 크기가 버퍼 임계값 이하면 버퍼링 처리로 전환
        // =====================================================
        const preProcessOptimization = this.checkPreProcessOptimization(
          transformParams,
          fileSize,
          streamThreshold,
          filePath,
        );

        if (preProcessOptimization.canOptimize) {
          this.logger.log('선처리 최적화 적용: 버퍼링 처리로 전환', {
            context: 'ResourceProcessingOrchestrator.selectTier',
            originalSize: `${(fileSize / 1024 / 1024).toFixed(2)}MB`,
            estimatedSize: preProcessOptimization.estimatedSize
              ? `${(preProcessOptimization.estimatedSize / 1024 / 1024).toFixed(2)}MB`
              : 'N/A',
            reductionRatio: preProcessOptimization.reductionRatio
              ? `${Math.round(preProcessOptimization.reductionRatio * 100)}%`
              : 'N/A',
            reason: preProcessOptimization.reason,
          });

          return {
            tier: 'buffering',
            fileSize,
            streamThreshold,
            redirectThreshold,
            reason: 'optimistic-pre-process-optimization',
          };
        }
        // =====================================================

        // 대용량 이미지 + 포맷 변환 요청이 있는 경우 처리
        const isGifSource = filePath.toLowerCase().endsWith('.gif');
        const hasFormatConversion = transformParams.format !== undefined;

        if (hasFormatConversion) {
          // FFmpeg 기반 변환 (메모리 효율적)
          // 1. 비디오 포맷(MP4/WebM): GIF/Animated WebP → Video
          // 2. WebP 포맷: 모든 이미지 → WebP (FFmpeg libwebp)
          const isVideoFormatConversion =
            transformParams.format === 'mp4' ||
            transformParams.format === 'webm';
          const isWebpFormatConversion = transformParams.format === 'webp';

          // 비디오 변환은 GIF/WebP 소스에서만 지원
          // FFmpeg 파이프 스트리밍으로 빠른 응답 시작 가능
          if (isVideoFormatConversion && isGifSource) {
            this.logger.log('대용량 GIF → 비디오 변환: FFmpeg 스트리밍 처리', {
              context: 'ResourceProcessingOrchestrator.selectTier',
              fileSize: `${(fileSize / 1024 / 1024).toFixed(2)}MB`,
              targetFormat: transformParams.format,
              streaming: true,
            });

            return {
              tier: 'streaming-ffmpeg',
              fileSize,
              streamThreshold,
              redirectThreshold,
              reason: 'large-gif-video-streaming',
            };
          }

          // WebP 변환은 모든 이미지에서 FFmpeg로 처리 가능
          if (isWebpFormatConversion) {
            this.logger.log('대용량 이미지 → WebP 변환: FFmpeg 버퍼링 처리', {
              context: 'ResourceProcessingOrchestrator.selectTier',
              fileSize: `${(fileSize / 1024 / 1024).toFixed(2)}MB`,
              targetFormat: 'webp',
              useFFmpeg: true,
            });

            return {
              tier: 'buffering',
              fileSize,
              streamThreshold,
              redirectThreshold,
              reason: 'large-image-webp-conversion-ffmpeg',
            };
          }

          // AVIF 등 다른 포맷 변환은 Sharp가 처리하므로 메모리 제한
          // 대용량 이미지는 픽셀 제한 초과 위험
          if (isGifSource) {
            return {
              tier: 'streaming-transform-ignored',
              fileSize,
              streamThreshold,
              redirectThreshold,
              reason: 'large-gif-format-conversion-not-supported',
              ignoredParams: { format: classification.streamableParams.format },
            };
          }
        }

        // 스트리밍 가능한 파라미터가 있는 경우
        if (classification.hasStreamableParams) {
          // 모든 변환이 스트리밍 가능한 경우
          if (classification.isStreamable) {
            return {
              tier: 'streaming-transform',
              fileSize,
              streamThreshold,
              redirectThreshold,
              reason: 'large-file-streaming-transform',
              streamableParams: classification.streamableParams,
            };
          }

          // 일부 변환만 스트리밍 가능한 경우 (스트리밍 가능한 것만 적용)
          return {
            tier: 'streaming-transform',
            fileSize,
            streamThreshold,
            redirectThreshold,
            reason: 'large-file-partial-transform',
            streamableParams: classification.streamableParams,
            ignoredParams: classification.bufferRequiredParams,
          };
        }

        // 모든 변환이 버퍼 필요 → 변환 무시
        return {
          tier: 'streaming-transform-ignored',
          fileSize,
          streamThreshold,
          redirectThreshold,
          reason: 'large-file-transform-requires-buffer',
          ignoredParams: classification.bufferRequiredParams,
        };
      }

      // 이미지가 아닌 리소스는 기존 로직 유지 (변환 무시)
      return {
        tier: 'streaming-transform-ignored',
        fileSize,
        streamThreshold,
        redirectThreshold,
        reason: 'large-file-transform-ignored',
      };
    }

    // Tier 1: BUFFERING (소용량, 변환 지원)
    return {
      tier: 'buffering',
      fileSize,
      streamThreshold,
      redirectThreshold,
      reason: 'small-file-transform-supported',
    };
  }

  /**
   * 선처리 최적화 가능 여부 체크
   *
   * 대용량 이미지에 리사이징/추출 파라미터가 있을 때
   * 예상 출력 크기를 계산하여 버퍼링 처리로 전환할지 결정
   *
   * @param transformParams - 이미지 변환 파라미터
   * @param fileSize - 원본 파일 크기
   * @param bufferThreshold - 버퍼 처리 임계값
   * @param filePath - 파일 경로 (이미지 크기 추정용)
   * @returns 최적화 가능 여부 및 예상 크기
   */
  private checkPreProcessOptimization(
    transformParams: ImageTransformParams,
    fileSize: number,
    bufferThreshold: number,
    filePath: string,
  ): {
    canOptimize: boolean;
    estimatedSize?: number;
    reductionRatio?: number;
    reason: string;
  } {
    const maxInputSize = RESOURCE_LIMITS.IMAGE.OPTIMISTIC_PRE_PROCESS_MAX_INPUT;
    const safetyMargin =
      RESOURCE_LIMITS.IMAGE.OPTIMISTIC_PRE_PROCESS_SAFETY_MARGIN;

    // 이미지 크기를 알 수 없으므로 보수적으로 추정
    // 일반적인 이미지 해상도를 기반으로 추정 (파일 크기 기반)
    // 평균적으로 1MB 압축 이미지 ≈ 1000x1000 픽셀 (JPEG 기준)
    // GIF의 경우 프레임 수를 고려해야 하지만 여기서는 단순화
    const estimatedPixelsPerMB = 1_000_000; // 1백만 픽셀/MB (보수적 추정)
    const fileSizeMB = fileSize / (1024 * 1024);

    // 파일 크기 기반 해상도 추정 (정사각형 가정)
    const estimatedTotalPixels = fileSizeMB * estimatedPixelsPerMB;
    const estimatedDimension = Math.sqrt(estimatedTotalPixels);

    // GIF의 경우 프레임 수 추정 (파일 크기에 비례)
    // 일반적인 GIF: 100KB/프레임 (보수적 추정)
    const isGif = filePath.toLowerCase().endsWith('.gif');
    const estimatedFrameCount = isGif
      ? Math.max(1, Math.floor(fileSizeMB * 10))
      : 1;

    const metadata = {
      fileSize,
      width: Math.round(estimatedDimension),
      height: Math.round(estimatedDimension),
      frameCount: estimatedFrameCount,
    };

    const result = canOptimizeWithPreProcess(
      transformParams,
      metadata,
      bufferThreshold,
      maxInputSize,
      safetyMargin,
    );

    return {
      canOptimize: result.canOptimize,
      estimatedSize: result.estimation?.estimatedBytes,
      reductionRatio: result.estimation?.reductionRatio,
      reason: result.reason,
    };
  }
}

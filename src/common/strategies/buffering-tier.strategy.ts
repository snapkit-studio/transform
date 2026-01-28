import { Injectable, Logger } from '@nestjs/common';
import type { ITierStrategy } from './tier-strategy.interface';
import type {
  ResourceProcessingContext,
  TierDecision,
  ProcessingResult,
} from '@/common/types/resource-processing.types';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';
import { ResourceResponseBuilder } from '@/common/responses/resource-response.builder';

/**
 * Tier 1: BUFFERING 전략 (변환 지원)
 * 소용량 파일(임계값 미만)을 버퍼링 방식으로 처리하며 변환 지원
 */
@Injectable()
export class BufferingTierStrategy implements ITierStrategy {
  private readonly logger = new Logger(BufferingTierStrategy.name);

  constructor(
    private readonly errorHandler: ErrorHandlerService,
    private readonly perfMonitor: PerformanceMonitorService,
    private readonly responseBuilder: ResourceResponseBuilder,
  ) {}

  canHandle(decision: TierDecision): boolean {
    return decision.tier === 'buffering';
  }

  async execute(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult> {
    const {
      request,
      response: res,
      storageType,
      filePath,
      resourceType,
      transformParams,
      timer,
      fileExtension,
    } = context;

    this.logger.log('버퍼링 방식으로 처리 (변환 지원)', {
      context: `BufferingTierStrategy.execute (${resourceType})`,
      filePath,
    });

    try {
      // 원본 리소스 가져오기
      const fetchTimer = this.perfMonitor.startTimer();
      const originalResource = await resourceService.getOriginalResource(
        storageType,
        filePath,
      );
      const fetchDuration = fetchTimer.getDuration();

      if (!originalResource) {
        res.status(404).send(`${resourceType} not found`);
        return { success: false, sent: true };
      }

      // 리소스 변환 처리
      // additionalParams:
      // - image: [contentType, acceptHeader]
      // - spreadsheet: [fileExtension]
      // - others: [fileExtension] (기본)
      const transformTimer = this.perfMonitor.startTimer();

      let additionalParams: unknown[] = [fileExtension];
      if (resourceType === 'image') {
        // 이미지: contentType과 acceptHeader 전달
        const acceptHeader = (transformParams as { _acceptHeader?: string })
          ._acceptHeader;
        additionalParams = [originalResource.contentType, acceptHeader];
      }

      const transformedResource = await resourceService.transformResource(
        originalResource.buffer,
        transformParams,
        ...additionalParams,
      );
      const transformDuration = transformTimer.getDuration();

      // 성능 메트릭 로깅
      const metrics = this.perfMonitor.getPerformanceMetrics(
        timer,
        fetchDuration,
        transformDuration,
        filePath,
        transformedResource.buffer.length,
      );
      this.perfMonitor.logPerformanceMetrics(metrics);

      // ResponseBuilder를 통해 응답 전송 (헤더 설정 중앙화)
      this.responseBuilder.send(
        res,
        transformedResource,
        filePath,
        transformParams.disposition,
      );

      return { success: true, sent: true };
    } catch (error) {
      // 타임아웃 에러 체크
      if (this.errorHandler.isTimeoutError(error)) {
        return await this.handleTimeoutFallback(
          context,
          resourceService,
          error,
        );
      }

      // Sentry에 에러 보고
      this.errorHandler.captureException(error, {
        component: `${resourceType}-service`,
        errorType: 'request-error',
        extra: {
          uri: request.url,
          totalDuration: timer.getDuration(),
        },
      });

      throw error;
    }
  }

  /**
   * 타임아웃 발생 시 원본으로 Fallback
   */
  private async handleTimeoutFallback(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
    error: unknown,
  ): Promise<ProcessingResult> {
    const {
      request,
      response: res,
      storageType,
      filePath,
      resourceType,
      timer,
    } = context;

    this.logger.warn(`타임아웃 발생, 원본 ${resourceType} 반환`, {
      context: `BufferingTierStrategy.handleTimeoutFallback (${resourceType})`,
      error: error instanceof Error ? error.message : String(error),
      totalDuration: timer.getDuration(),
    });

    // Sentry에 warning 수준으로 보고
    this.errorHandler.captureException(error, {
      component: `${resourceType}-service`,
      errorType: 'timeout-fallback',
      tags: {
        fallback_reason: 'timeout',
        resource_type: resourceType,
      },
      extra: {
        uri: request.url,
        totalDuration: timer.getDuration(),
      },
    });

    try {
      // 원본 리소스 가져오기 (타임아웃 더 길게)
      const resource = await resourceService.getOriginalResource(
        storageType,
        filePath,
      );

      if (!resource) {
        res.status(404).send(`${resourceType} not found`);
        return { success: false, sent: true };
      }

      // ResponseBuilder를 통해 원본 응답 전송
      this.responseBuilder.sendOriginal(res, resource, filePath, 'timeout');

      return { success: true, sent: true };
    } catch (fallbackError) {
      // Fallback도 실패한 경우 에러 응답
      this.logger.error(`Fallback 원본 ${resourceType} 가져오기 실패`, {
        context: `BufferingTierStrategy.handleTimeoutFallback (${resourceType})`,
        error:
          fallbackError instanceof Error
            ? fallbackError
            : new Error(String(fallbackError)),
      });

      throw fallbackError;
    }
  }
}

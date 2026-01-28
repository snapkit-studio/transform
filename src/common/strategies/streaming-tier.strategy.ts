import { Injectable, Logger } from '@nestjs/common';
import type { ITierStrategy } from './tier-strategy.interface';
import type {
  ResourceProcessingContext,
  TierDecision,
  ProcessingResult,
} from '@/common/types/resource-processing.types';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import {
  getExtensionFromContentType,
  extractFilenameFromKey,
  buildContentDisposition,
} from '@/common/utils/content-disposition.util';

/**
 * Tier 2: STREAMING 전략 (변환 없음)
 * 중대용량 파일(스트리밍 임계값 이상, 변환 요청 없음)을 스트리밍 방식으로 처리
 */
@Injectable()
export class StreamingTierStrategy implements ITierStrategy {
  private readonly logger = new Logger(StreamingTierStrategy.name);

  canHandle(decision: TierDecision): boolean {
    return decision.tier === 'streaming';
  }

  async execute(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult> {
    const {
      response: res,
      storageType,
      filePath,
      resourceType,
      timer,
      transformParams,
    } = context;

    this.logger.log('대용량 파일 감지, 스트리밍 방식으로 처리', {
      context: `StreamingTierStrategy.execute (${resourceType})`,
      filePath,
    });

    try {
      const { stream, contentType, contentLength } =
        await resourceService.getOriginalResourceStream(storageType, filePath);

      const duration = timer.getDuration();

      this.logger.log('스트리밍 응답 전송 시작', {
        context: `StreamingTierStrategy.execute (${resourceType})`,
        contentType,
        contentLength: contentLength
          ? `${(contentLength / 1024 / 1024).toFixed(2)}MB`
          : 'unknown',
        duration: `${duration}ms`,
      });

      // Content-Disposition 헤더 설정
      const extension = getExtensionFromContentType(contentType);
      const filename = extractFilenameFromKey(filePath, extension);
      const contentDisposition = buildContentDisposition(
        filename,
        transformParams.disposition,
      );
      res.header('Content-Disposition', contentDisposition);

      res.header('Content-Type', contentType);
      res.header('Cache-Control', 'public, max-age=31536000, immutable');
      res.header('X-Transform-Strategy', 'streaming');
      res.header('X-Transform-Reason', 'large-file-no-transform');

      if (contentLength) {
        res.header('Content-Length', contentLength.toString());
      }

      res.send(stream);

      return { success: true, sent: true };
    } catch (error) {
      this.logger.error('스트리밍 방식 처리 실패', {
        context: `StreamingTierStrategy.execute (${resourceType})`,
        error: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }
  }
}

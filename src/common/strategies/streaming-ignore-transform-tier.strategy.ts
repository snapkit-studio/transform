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
 * Tier 2-B: STREAMING 전략 (변환 요청 무시)
 * 중대용량 파일(스트리밍 임계값 이상, 변환 요청 있음)을 변환 무시하고 원본 스트리밍
 */
@Injectable()
export class StreamingIgnoreTransformTierStrategy implements ITierStrategy {
  private readonly logger = new Logger(
    StreamingIgnoreTransformTierStrategy.name,
  );

  canHandle(decision: TierDecision): boolean {
    return decision.tier === 'streaming-transform-ignored';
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
      transformParams,
    } = context;

    this.logger.log('대용량 파일 + 변환 요청, 변환 무시하고 원본 스트리밍', {
      context: `StreamingIgnoreTransformTierStrategy.execute (${resourceType})`,
      filePath,
    });

    try {
      const { stream, contentType, contentLength } =
        await resourceService.getOriginalResourceStream(storageType, filePath);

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
      res.header('X-Transform-Reason', 'large-file-transform-ignored');
      res.header('X-Transform-Original', 'true');

      if (contentLength) {
        res.header('Content-Length', contentLength.toString());
      }

      res.send(stream);

      return { success: true, sent: true };
    } catch (error) {
      this.logger.error('스트리밍 방식 처리 실패', {
        context: `StreamingIgnoreTransformTierStrategy.execute (${resourceType})`,
        error: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }
  }
}

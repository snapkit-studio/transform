import { Injectable, Logger } from '@nestjs/common';
import type { ITierStrategy } from './tier-strategy.interface';
import type {
  ResourceProcessingContext,
  TierDecision,
  ProcessingResult,
} from '@/common/types/resource-processing.types';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';

/**
 * Tier 3: REDIRECT 전략
 * 초대용량 파일(리다이렉트 임계값 이상)을 S3 Pre-signed URL로 리다이렉트
 */
@Injectable()
export class RedirectTierStrategy implements ITierStrategy {
  private readonly logger = new Logger(RedirectTierStrategy.name);

  canHandle(decision: TierDecision): boolean {
    return decision.tier === 'redirect';
  }

  async execute(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult> {
    const { response: res, storageType, filePath, resourceType } = context;

    this.logger.log('대용량 파일 감지, S3 리다이렉트', {
      context: `RedirectTierStrategy.execute (${resourceType})`,
      filePath,
    });

    try {
      const presignedUrl = await resourceService.generatePresignedUrl(
        storageType,
        filePath,
        3600, // 1시간 유효
      );

      res.status(302);
      res.header('Location', presignedUrl);
      res.header('X-Transform-Strategy', 'redirect');
      res.header('X-Transform-Reason', 'large-file');
      res.header('Cache-Control', 'public, max-age=3600');
      res.send();

      return { success: true, sent: true };
    } catch (error) {
      this.logger.error('Pre-signed URL 생성 실패', {
        error: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }
  }
}

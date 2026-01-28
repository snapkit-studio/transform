import type {
  ResourceProcessingContext,
  TierDecision,
  ProcessingResult,
} from '@/common/types/resource-processing.types';
import type { IResourceService } from '@/common/interfaces/resource-service.interface.ts';

/**
 * Tier 처리 전략 인터페이스
 * Strategy Pattern을 사용하여 각 Tier별 처리 로직을 캡슐화
 */
export interface ITierStrategy {
  /**
   * 이 전략으로 처리 가능한지 체크
   * @param decision Tier 선택 결정
   * @returns 처리 가능 여부
   */
  canHandle(decision: TierDecision): boolean;

  /**
   * Tier 전략 실행
   * @param context 리소스 처리 컨텍스트
   * @param resourceService 리소스 서비스
   * @returns 처리 결과
   */
  execute(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult>;
}

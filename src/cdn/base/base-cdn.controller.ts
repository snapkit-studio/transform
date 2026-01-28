import { FastifyReply, FastifyRequest } from 'fastify';
import type { ITransformParser } from '@/common/interfaces/transform-parser.interface';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type { ResourceProcessingContext } from '@/common/types/resource-processing.types';
import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';
import { ResourceProcessingOrchestrator } from '@/common/services/resource-processing-orchestrator.service';
import { CdnParams } from '../decorators/cdn-params.decorator';

/**
 * Base CDN Controller
 *
 * 모든 CDN 컨트롤러의 공통 로직을 집중화하는 추상 클래스
 * - Transform 파라미터 파싱
 * - ResourceProcessingContext 생성
 * - Orchestrator 호출
 *
 * @template TQuery HTTP 쿼리 파라미터 타입
 * @template TParams Transform 파라미터 타입
 * @template TService 리소스 서비스 타입
 */
export abstract class BaseCdnController<
  TQuery,
  TParams,
  TService extends IResourceService,
> {
  constructor(
    protected readonly service: TService,
    protected readonly parser: ITransformParser<TQuery, TParams>,
    protected readonly errorHandler: ErrorHandlerService,
    protected readonly perfMonitor: PerformanceMonitorService,
    protected readonly orchestrator: ResourceProcessingOrchestrator,
  ) {}

  /**
   * 리소스 타입 반환 (예: 'image', 'audio', 'video')
   */
  protected abstract getResourceType(): string;

  /**
   * 리소스 타입 Enum 반환
   */
  protected abstract getResourceTypeEnum(): string;

  /**
   * Transform 파라미터에 변환이 있는지 확인
   */
  protected abstract hasTransform(params: TParams): boolean;

  /**
   * 추가 컨텍스트 데이터 준비 (선택적 오버라이드)
   * @param _request Fastify Request
   * @param _cdnParams CDN 파라미터
   * @param _query 쿼리 파라미터
   * @returns 추가 컨텍스트 객체 (transformParams에 병합됨)
   */
  // eslint-disable-next-line @typescript-eslint/require-await
  protected async prepareAdditionalContext(
    _request: FastifyRequest,
    _cdnParams: CdnParams,
    _query: TQuery,
  ): Promise<Record<string, unknown>> {
    return {};
  }

  /**
   * 공통 리소스 처리 메서드
   *
   * 모든 CDN 컨트롤러의 핵심 처리 로직:
   * 1. Transform 파라미터 파싱
   * 2. 타이머 시작
   * 3. 추가 컨텍스트 준비
   * 4. ResourceProcessingContext 생성
   * 5. Orchestrator로 처리
   */
  protected async processResource(
    request: FastifyRequest,
    cdnParams: CdnParams,
    query: TQuery,
    res: FastifyReply,
  ): Promise<void> {
    const { storageType, filePath } = cdnParams;

    // 1. Transform 파라미터 파싱
    const transformParams = this.parser.parse(query);
    const hasTransform = this.hasTransform(transformParams);

    // 2. 타이머 시작
    const timer = this.perfMonitor.startTimer();

    // 3. 추가 컨텍스트 준비
    const additionalContext = await this.prepareAdditionalContext(
      request,
      cdnParams,
      query,
    );

    // 4. ResourceProcessingContext 생성
    const context: ResourceProcessingContext = {
      request,
      response: res,
      storageType,
      filePath,
      resourceType: this.getResourceType(),
      resourceTypeEnum: this.getResourceTypeEnum(),
      transformParams: { ...transformParams, ...additionalContext },
      hasTransform,
      timer,
    };

    // 5. Orchestrator로 처리
    await this.orchestrator.processResource(context, this.service);
  }
}

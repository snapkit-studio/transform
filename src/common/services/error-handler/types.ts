/**
 * 에러 컨텍스트 정보
 * Sentry 보고 시 사용되는 추가 정보
 */
export interface ErrorContext {
  /** 컴포넌트/서비스 이름 (예: 'image-service', 'video-service') */
  component: string;

  /** 에러 타입 (예: 'request-error', 'transform-error', 'timeout') */
  errorType: string;

  /** 추가 태그 정보 */
  tags?: Record<string, string>;

  /** 추가 상세 정보 */
  extra?: Record<string, any>;
}

/**
 * 성능 경고 컨텍스트
 * 장시간 처리 감지 시 사용
 */
export interface PerformanceWarningContext {
  /** 컴포넌트/서비스 이름 */
  component: string;

  /** 전체 처리 시간 (ms) */
  totalDuration: number;

  /** 리소스 fetch 시간 (ms) */
  fetchDuration: number;

  /** 변환 처리 시간 (ms) */
  transformDuration: number;

  /** 리소스 키 (S3 키 또는 URL) */
  resourceKey: string;

  /** 출력 포맷 (optional) */
  format?: string;

  /** 리소스 크기 (bytes) */
  resourceSize?: number;
}

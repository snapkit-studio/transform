/**
 * 성능 타이머 인터페이스
 */
export interface PerformanceTimer {
  /** 타이머 시작 시간 (timestamp) */
  startTime: number;

  /** 경과 시간 조회 함수 (ms) */
  getDuration: () => number;
}

/**
 * 성능 메트릭 정보
 */
export interface PerformanceMetrics {
  /** 전체 처리 시간 (ms) */
  totalDuration: number;

  /** 리소스 fetch 시간 (ms) */
  fetchDuration: number;

  /** 변환 처리 시간 (ms) */
  transformDuration: number;

  /** 리소스 키 (S3 키 또는 URL) */
  resourceKey: string;

  /** 리소스 크기 (bytes, optional) */
  resourceSize?: number;

  /** 출력 포맷 (optional) */
  format?: string;
}

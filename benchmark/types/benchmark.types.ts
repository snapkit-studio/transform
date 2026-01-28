/**
 * 벤치마크 공통 타입 정의
 */

/**
 * 리소스 타입
 */
export enum ResourceType {
  IMAGE = 'image',
  VIDEO = 'video',
  AUDIO = 'audio',
  DOCUMENT = 'document',
  FONT = 'font',
}

/**
 * 벤치마크 결과
 */
export interface BenchmarkResult {
  /** 벤치마크 이름 */
  name: string;

  /** 리소스 타입 */
  resourceType: ResourceType;

  /** 파일 크기 (bytes) */
  fileSize: number;

  /** 변환 파라미터 */
  transformParams: Record<string, any>;

  /** 평균 처리 시간 (ms) */
  avgTime: number;

  /** 최소 처리 시간 (ms) */
  minTime: number;

  /** 최대 처리 시간 (ms) */
  maxTime: number;

  /** P50 백분위수 (ms) */
  p50: number;

  /** P95 백분위수 (ms) */
  p95: number;

  /** P99 백분위수 (ms) */
  p99: number;

  /** 초당 처리 횟수 (ops/sec) */
  opsPerSec: number;

  /** 실행 횟수 */
  iterations: number;

  /** 에러 횟수 */
  errors: number;

  /** 타임아웃 횟수 */
  timeouts: number;

  /** 메모리 사용량 (bytes) */
  memoryUsage?: {
    heapUsed: number;
    heapTotal: number;
    external: number;
    rss: number;
  };

  /** 실행 시각 */
  timestamp: string;
}

/**
 * 부하 테스트 결과
 */
export interface LoadTestResult {
  /** 테스트 이름 */
  name: string;

  /** 리소스 타입 */
  resourceType: ResourceType;

  /** 동시 요청 수 */
  concurrentRequests: number;

  /** 총 요청 수 */
  totalRequests: number;

  /** 성공 요청 수 */
  successfulRequests: number;

  /** 실패 요청 수 */
  failedRequests: number;

  /** 평균 응답 시간 (ms) */
  avgResponseTime: number;

  /** 최소 응답 시간 (ms) */
  minResponseTime: number;

  /** 최대 응답 시간 (ms) */
  maxResponseTime: number;

  /** P50 백분위수 (ms) */
  p50: number;

  /** P95 백분위수 (ms) */
  p95: number;

  /** P99 백분위수 (ms) */
  p99: number;

  /** 처리량 (requests/sec) */
  throughput: number;

  /** 에러율 (%) */
  errorRate: number;

  /** 테스트 지속 시간 (ms) */
  duration: number;

  /** 실행 시각 */
  timestamp: string;
}

/**
 * 캐시 효율성 결과
 */
export interface CacheEfficiencyResult {
  /** 테스트 이름 */
  name: string;

  /** 총 요청 수 */
  totalRequests: number;

  /** 캐시 히트 수 */
  cacheHits: number;

  /** 캐시 미스 수 */
  cacheMisses: number;

  /** 캐시 히트율 (%) */
  hitRate: number;

  /** Cold start 평균 시간 (ms) */
  coldStartAvg: number;

  /** Warm cache 평균 시간 (ms) */
  warmCacheAvg: number;

  /** 성능 향상 비율 (%) */
  improvementRate: number;

  /** 캐시 메모리 사용량 (bytes) */
  cacheMemoryUsage: number;

  /** 실행 시각 */
  timestamp: string;
}

/**
 * 성능 회귀 감지 결과
 */
export interface RegressionResult {
  /** 벤치마크 이름 */
  name: string;

  /** 리소스 타입 */
  resourceType: ResourceType;

  /** 현재 평균 시간 (ms) */
  currentAvgTime: number;

  /** 기준 평균 시간 (ms) */
  baselineAvgTime: number;

  /** 변화율 (%) */
  changeRate: number;

  /** 회귀 여부 */
  isRegression: boolean;

  /** 회귀 심각도 */
  severity: 'low' | 'medium' | 'high' | 'critical';

  /** 상세 메시지 */
  message: string;
}

/**
 * 통합 벤치마크 리포트
 */
export interface BenchmarkReport {
  /** 리포트 생성 시각 */
  timestamp: string;

  /** 시스템 정보 */
  system: {
    platform: string;
    cpus: number;
    totalMemory: number;
    nodeVersion: string;
  };

  /** 리소스별 결과 */
  results: {
    image: BenchmarkResult[];
    video: BenchmarkResult[];
    audio: BenchmarkResult[];
    document: BenchmarkResult[];
    font: BenchmarkResult[];
  };

  /** 부하 테스트 결과 */
  loadTests: LoadTestResult[];

  /** 캐시 효율성 결과 */
  cacheEfficiency: CacheEfficiencyResult[];

  /** 성능 회귀 감지 결과 */
  regressions: RegressionResult[];

  /** 요약 통계 */
  summary: {
    totalBenchmarks: number;
    totalDuration: number;
    regressionCount: number;
    improvementCount: number;
  };
}

/**
 * 벤치마크 설정
 */
export interface BenchmarkConfig {
  /** 반복 실행 횟수 */
  iterations: number;

  /** 워밍업 실행 횟수 */
  warmupIterations: number;

  /** 타임아웃 (ms) */
  timeout: number;

  /** 메모리 프로파일링 활성화 */
  enableMemoryProfiling: boolean;

  /** 회귀 감지 임계값 (%) */
  regressionThreshold: number;

  /** 결과 저장 경로 */
  resultsPath: string;

  /** 기준 결과 파일 경로 */
  baselinePath: string;
}

/**
 * 리소스 샘플 정의
 */
export interface ResourceSample {
  /** 샘플 이름 */
  name: string;

  /** 파일 경로 */
  path: string;

  /** 파일 크기 (bytes) */
  size: number;

  /** 설명 */
  description: string;
}

/**
 * 성능 임계값
 */
export interface PerformanceThreshold {
  /** 리소스 타입 */
  resourceType: ResourceType;

  /** 파일 크기 범위 */
  sizeRange: {
    min: number;
    max: number;
  };

  /** 최대 허용 시간 (ms) */
  maxTime: number;

  /** 최소 처리량 (ops/sec) */
  minThroughput: number;

  /** 최대 메모리 사용량 (bytes) */
  maxMemory?: number;
}

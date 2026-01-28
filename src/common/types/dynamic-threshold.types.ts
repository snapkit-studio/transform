/**
 * 동적 메모리 기반 리소스 처리 임계값 타입 정의
 *
 * t3a.medium (4GB RAM, heap limit 1536MB) 환경에서
 * 런타임 메모리 상태에 따라 BUFFER_TO_STREAM 및 MAX_CONCURRENT를 동적으로 조정
 */

/**
 * 동적 임계값 계산 결과
 */
export interface DynamicThresholdValues {
  /** 동적 BUFFER_TO_STREAM (bytes) */
  bufferThreshold: number;
  /** 동적 MAX_CONCURRENT */
  maxConcurrent: number;
}

/**
 * 캐시된 임계값 (TTL 관리용)
 */
export interface CachedThreshold extends DynamicThresholdValues {
  /** 캐시 생성 시간 (ms) */
  timestamp: number;
}

/**
 * 메모리 압박 수준
 *
 * 메모리 사용률에 따라 5단계로 구분하여
 * 각 수준별 다른 동적 조정 정책 적용
 */
export enum MemoryPressureLevel {
  /** < 50%: 확장 가능 (MAX_CONCURRENT 증가, BUFFER 상한 확장) */
  LOW = 'low',
  /** 50-70%: 기본값 유지 */
  NORMAL = 'normal',
  /** 70-80%: 약간 축소 */
  MODERATE = 'moderate',
  /** 80-90%: 적극 축소 */
  HIGH = 'high',
  /** > 90%: 최소값 사용 */
  CRITICAL = 'critical',
}

/**
 * 메모리 압박 수준별 임계값
 */
export interface PressureLevelThresholds {
  LOW: number;
  NORMAL: number;
  MODERATE: number;
  HIGH: number;
}

/**
 * 동적 임계값 서비스 설정
 */
export interface DynamicThresholdConfig {
  /** 캐시 TTL (ms) */
  cacheTtlMs: number;
  /** BUFFER_TO_STREAM 하한 (bytes) */
  minBufferThreshold: number;
  /** BUFFER_TO_STREAM 상한 (bytes) */
  maxBufferThreshold: number;
  /** MAX_CONCURRENT 하한 */
  minConcurrent: number;
  /** MAX_CONCURRENT 상한 배수 (기본값 대비) */
  maxConcurrentMultiplier: number;
  /** 안전 버퍼 비율 (예: 0.8 = 20% 안전 마진) */
  safetyBufferRatio: number;
  /** 메모리 압박 수준 임계값 */
  pressureLevels: PressureLevelThresholds;
}

/**
 * 기본 동적 임계값 설정
 */
export const DEFAULT_DYNAMIC_THRESHOLD_CONFIG: DynamicThresholdConfig = {
  cacheTtlMs: 100,
  minBufferThreshold: 20 * 1024 * 1024, // 20MB
  maxBufferThreshold: 150 * 1024 * 1024, // 150MB
  minConcurrent: 1,
  maxConcurrentMultiplier: 1.67, // 기본값의 최대 1.67배 (3→5)
  safetyBufferRatio: 0.8, // 20% 안전 마진
  pressureLevels: {
    LOW: 0.5, // < 50%: 확장 가능
    NORMAL: 0.7, // 50-70%: 기본값
    MODERATE: 0.8, // 70-80%: 약간 축소
    HIGH: 0.9, // 80-90%: 적극 축소
  },
};

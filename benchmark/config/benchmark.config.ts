import * as os from 'os';
import * as path from 'path';
import { BenchmarkConfig } from '../types/benchmark.types';

/**
 * 벤치마크 전역 설정
 *
 * t3a.medium EC2 인스턴스 기준 (2 vCPU, 4GB RAM)
 */
export const BENCHMARK_CONFIG: BenchmarkConfig = {
  /**
   * 반복 실행 횟수
   * 각 벤치마크를 몇 번 실행할지 결정
   */
  iterations: 10,

  /**
   * 워밍업 실행 횟수
   * 정확한 측정을 위해 사전 실행
   */
  warmupIterations: 3,

  /**
   * 타임아웃 (ms)
   * 벤치마크 실행 최대 시간
   */
  timeout: 300000, // 5분

  /**
   * 메모리 프로파일링 활성화
   * 메모리 사용량 측정 여부
   */
  enableMemoryProfiling: true,

  /**
   * 회귀 감지 임계값 (%)
   * 이 비율 이상 느려지면 회귀로 판단
   */
  regressionThreshold: 20,

  /**
   * 결과 저장 경로
   */
  resultsPath: path.join(__dirname, '../results/latest.json'),

  /**
   * 기준 결과 파일 경로
   * 회귀 감지를 위한 기준 데이터
   */
  baselinePath: path.join(__dirname, '../results/baseline.json'),
};

/**
 * 시스템 정보
 */
export const SYSTEM_INFO = {
  platform: os.platform(),
  cpus: os.cpus().length,
  totalMemory: os.totalmem(),
  nodeVersion: process.version,
  arch: os.arch(),
  hostname: os.hostname(),
};

/**
 * 벤치마크 실행 모드
 */
export enum BenchmarkMode {
  /** 전체 벤치마크 */
  FULL = 'full',

  /** 빠른 벤치마크 (iterations 감소) */
  QUICK = 'quick',

  /** 특정 리소스만 */
  SINGLE_RESOURCE = 'single-resource',

  /** 부하 테스트만 */
  LOAD_TEST_ONLY = 'load-test-only',
}

/**
 * 빠른 벤치마크 설정
 */
export const QUICK_BENCHMARK_CONFIG: BenchmarkConfig = {
  ...BENCHMARK_CONFIG,
  iterations: 3,
  warmupIterations: 1,
  enableMemoryProfiling: false,
};

/**
 * CI/CD 환경 감지
 */
export const IS_CI = process.env.CI === 'true';

/**
 * CI 환경 벤치마크 설정
 * CI에서는 빠르게 실행
 */
export const CI_BENCHMARK_CONFIG: BenchmarkConfig = {
  ...BENCHMARK_CONFIG,
  iterations: 5,
  warmupIterations: 2,
  timeout: 180000, // 3분
};

/**
 * 현재 환경에 맞는 설정 반환
 */
export function getCurrentConfig(
  mode: BenchmarkMode = BenchmarkMode.FULL,
): BenchmarkConfig {
  if (IS_CI) {
    return CI_BENCHMARK_CONFIG;
  }

  switch (mode) {
    case BenchmarkMode.QUICK:
      return QUICK_BENCHMARK_CONFIG;
    case BenchmarkMode.FULL:
    case BenchmarkMode.SINGLE_RESOURCE:
    case BenchmarkMode.LOAD_TEST_ONLY:
    default:
      return BENCHMARK_CONFIG;
  }
}

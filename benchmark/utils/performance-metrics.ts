import * as v8 from 'v8';
import { BenchmarkResult } from '../types/benchmark.types';

/**
 * 성능 메트릭 계산 유틸리티
 */

/**
 * 백분위수 계산
 */
export function calculatePercentile(
  values: number[],
  percentile: number,
): number {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

/**
 * 평균 계산
 */
export function calculateAverage(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, val) => sum + val, 0) / values.length;
}

/**
 * 최소값 계산
 */
export function calculateMin(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.min(...values);
}

/**
 * 최대값 계산
 */
export function calculateMax(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.max(...values);
}

/**
 * 표준 편차 계산
 */
export function calculateStdDev(values: number[]): number {
  if (values.length === 0) return 0;

  const avg = calculateAverage(values);
  const squareDiffs = values.map((value) => Math.pow(value - avg, 2));
  const avgSquareDiff = calculateAverage(squareDiffs);
  return Math.sqrt(avgSquareDiff);
}

/**
 * 처리량 계산 (ops/sec)
 */
export function calculateThroughput(
  totalIterations: number,
  totalTime: number,
): number {
  if (totalTime === 0) return 0;
  return (totalIterations / totalTime) * 1000; // ms to sec
}

/**
 * 메모리 사용량 측정
 */
export function measureMemoryUsage() {
  const usage = process.memoryUsage();
  const heapStats = v8.getHeapStatistics();

  return {
    heapUsed: usage.heapUsed,
    heapTotal: usage.heapTotal,
    external: usage.external,
    rss: usage.rss,
    heapLimit: heapStats.heap_size_limit,
    heapAvailable: heapStats.heap_size_limit - usage.heapUsed,
  };
}

/**
 * 성능 타이머
 */
export class PerformanceTimer {
  private startTime: number = 0;
  private endTime: number = 0;
  private measurements: number[] = [];

  start(): void {
    this.startTime = performance.now();
  }

  stop(): void {
    this.endTime = performance.now();
    const duration = this.endTime - this.startTime;
    this.measurements.push(duration);
  }

  getDuration(): number {
    return this.endTime - this.startTime;
  }

  getMeasurements(): number[] {
    return [...this.measurements];
  }

  reset(): void {
    this.startTime = 0;
    this.endTime = 0;
    this.measurements = [];
  }

  getStatistics() {
    return {
      avg: calculateAverage(this.measurements),
      min: calculateMin(this.measurements),
      max: calculateMax(this.measurements),
      p50: calculatePercentile(this.measurements, 50),
      p95: calculatePercentile(this.measurements, 95),
      p99: calculatePercentile(this.measurements, 99),
      stdDev: calculateStdDev(this.measurements),
      count: this.measurements.length,
    };
  }
}

/**
 * 벤치마크 결과 생성
 */
export function createBenchmarkResult(
  name: string,
  resourceType: string,
  fileSize: number,
  transformParams: Record<string, any>,
  measurements: number[],
  errors: number = 0,
  timeouts: number = 0,
): BenchmarkResult {
  const totalTime = measurements.reduce((sum, val) => sum + val, 0);
  const iterations = measurements.length;

  return {
    name,
    resourceType: resourceType as any,
    fileSize,
    transformParams,
    avgTime: calculateAverage(measurements),
    minTime: calculateMin(measurements),
    maxTime: calculateMax(measurements),
    p50: calculatePercentile(measurements, 50),
    p95: calculatePercentile(measurements, 95),
    p99: calculatePercentile(measurements, 99),
    opsPerSec: calculateThroughput(iterations, totalTime),
    iterations,
    errors,
    timeouts,
    memoryUsage: measureMemoryUsage(),
    timestamp: new Date().toISOString(),
  };
}

/**
 * 파일 크기를 읽기 쉬운 형식으로 변환
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * 시간을 읽기 쉬운 형식으로 변환
 */
export function formatTime(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(2)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(2)}s`;
  return `${(ms / 60000).toFixed(2)}m`;
}

/**
 * 변화율 계산 (%)
 */
export function calculateChangeRate(current: number, baseline: number): number {
  if (baseline === 0) return 0;
  return ((current - baseline) / baseline) * 100;
}

/**
 * 성능 개선 여부 판단
 */
export function isImprovement(current: number, baseline: number): boolean {
  return current < baseline;
}

/**
 * 성능 회귀 여부 판단
 */
export function isRegression(
  current: number,
  baseline: number,
  threshold: number = 20,
): boolean {
  const changeRate = calculateChangeRate(current, baseline);
  return changeRate > threshold;
}

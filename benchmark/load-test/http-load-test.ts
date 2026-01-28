/**
 * HTTP 부하 테스트
 *
 * autocannon을 사용하여 다양한 변환 시나리오에 대한 부하 테스트 실행
 */

import autocannon from 'autocannon';
import {
  getTargetConfig,
  TEST_DURATION,
  TEST_IMAGES,
  TRANSFORM_SCENARIOS,
  type BenchmarkTarget,
} from '../config/endpoints.config';
import { LoadTestResult } from '../types/benchmark.types';

/**
 * HTTP 부하 테스트 실행
 */
export async function runHttpLoadTest(
  target: BenchmarkTarget = 'docker',
  duration: number = TEST_DURATION.normal,
): Promise<LoadTestResult[]> {
  const config = getTargetConfig(target);
  const results: LoadTestResult[] = [];

  console.log(`\n${'='.repeat(60)}`);
  console.log(`🎯 Target: ${config.name}`);
  console.log(`📍 URL: ${config.baseUrl}`);
  console.log(`⏱️  Duration: ${duration}s per scenario`);
  console.log('='.repeat(60));

  // 각 시나리오별 테스트
  for (const scenario of TRANSFORM_SCENARIOS) {
    console.log(`\n📊 Testing: ${scenario.name}`);
    console.log(`   ${scenario.description}`);

    const url = `${config.baseUrl}${TEST_IMAGES.medium}?transform=${scenario.params}`;

    try {
      const result = await autocannon({
        url,
        connections: 10, // 동시 연결 수
        duration, // 테스트 지속 시간 (초)
        pipelining: 1,
        headers: {
          'User-Agent': 'Snapkit-Benchmark/1.0',
        },
      });

      const loadTestResult: LoadTestResult = {
        name: scenario.name,
        resourceType: 'image' as any,
        concurrentRequests: 10,
        totalRequests: result.requests.total,
        successfulRequests: result.requests.total - result.errors,
        failedRequests: result.errors,
        avgResponseTime: result.latency.mean,
        minResponseTime: result.latency.min,
        maxResponseTime: result.latency.max,
        p50: result.latency.p50,
        p95: result.latency.p97_5,
        p99: result.latency.p99,
        throughput: result.throughput.mean,
        errorRate:
          result.requests.total > 0
            ? (result.errors / result.requests.total) * 100
            : 0,
        duration: result.duration,
        timestamp: new Date().toISOString(),
      };

      results.push(loadTestResult);

      // 결과 출력
      console.log(`   ✓ Requests: ${result.requests.total}`);
      console.log(`   ✓ Avg: ${result.latency.mean.toFixed(2)}ms`);
      console.log(`   ✓ P95: ${result.latency.p97_5.toFixed(2)}ms`);
      console.log(`   ✓ P99: ${result.latency.p99.toFixed(2)}ms`);
      console.log(
        `   ✓ Throughput: ${result.throughput.mean.toFixed(2)} req/sec`,
      );
      if (result.errors > 0) {
        console.log(
          `   ⚠️  Errors: ${result.errors} (${loadTestResult.errorRate.toFixed(2)}%)`,
        );
      }
    } catch (error) {
      console.error(`   ❌ Failed: ${error}`);
    }
  }

  return results;
}

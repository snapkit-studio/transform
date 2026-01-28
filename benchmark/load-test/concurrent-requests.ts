/**
 * 동시 요청 증가 테스트
 *
 * 동시 연결 수를 점진적으로 증가시켜 시스템의 처리 능력 측정
 */

import autocannon from 'autocannon';
import {
  CONCURRENCY_LEVELS,
  getTargetConfig,
  TEST_IMAGES,
  type BenchmarkTarget,
} from '../config/endpoints.config';

interface ConcurrentTestResult {
  connections: number;
  avgLatency: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
  throughput: number;
  totalRequests: number;
  errors: number;
  errorRate: number;
}

/**
 * 동시 요청 테스트 실행
 */
export async function testConcurrentRequests(
  target: BenchmarkTarget = 'docker',
): Promise<ConcurrentTestResult[]> {
  const config = getTargetConfig(target);
  const url = `${config.baseUrl}${TEST_IMAGES.medium}?transform=w:800,format:webp`;

  const results: ConcurrentTestResult[] = [];

  console.log(`\n${'='.repeat(60)}`);
  console.log(`🔀 Concurrent Requests Test - ${config.name}`);
  console.log('='.repeat(60));

  for (const connections of CONCURRENCY_LEVELS) {
    console.log(`\n📊 Testing ${connections} concurrent connections...`);

    try {
      const result = await autocannon({
        url,
        connections,
        duration: 20, // 20초
        pipelining: 1,
        headers: {
          'User-Agent': 'Snapkit-Benchmark/1.0',
        },
      });

      const testResult: ConcurrentTestResult = {
        connections,
        avgLatency: result.latency.mean,
        p50Latency: result.latency.p50,
        p95Latency: result.latency.p97_5,
        p99Latency: result.latency.p99,
        throughput: result.throughput.mean,
        totalRequests: result.requests.total,
        errors: result.errors,
        errorRate:
          result.requests.total > 0
            ? (result.errors / result.requests.total) * 100
            : 0,
      };

      results.push(testResult);

      // 결과 출력
      console.log(`  ✓ Total requests: ${result.requests.total}`);
      console.log(`  ✓ Avg: ${result.latency.mean.toFixed(2)}ms`);
      console.log(`  ✓ P95: ${result.latency.p97_5.toFixed(2)}ms`);
      console.log(`  ✓ P99: ${result.latency.p99.toFixed(2)}ms`);
      console.log(
        `  ✓ Throughput: ${result.throughput.mean.toFixed(2)} req/sec`,
      );
      if (result.errors > 0) {
        console.log(
          `  ⚠️  Errors: ${result.errors} (${testResult.errorRate.toFixed(2)}%)`,
        );
      }
    } catch (error) {
      console.error(`  ❌ Failed: ${error}`);
    }
  }

  // 요약
  console.log(`\n${'='.repeat(60)}`);
  console.log('📈 Summary:');
  console.log('='.repeat(60));
  console.log(
    '\n| Connections | Avg (ms) | P95 (ms) | Throughput (req/s) | Errors |',
  );
  console.log(
    '|-------------|----------|----------|-------------------|--------|',
  );
  results.forEach((r) => {
    console.log(
      `| ${r.connections.toString().padEnd(11)} | ${r.avgLatency.toFixed(2).padEnd(8)} | ${r.p95Latency.toFixed(2).padEnd(8)} | ${r.throughput.toFixed(2).padEnd(17)} | ${r.errors.toString().padEnd(6)} |`,
    );
  });

  return results;
}

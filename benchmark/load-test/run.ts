#!/usr/bin/env tsx

/**
 * 부하 테스트 메인 실행 스크립트
 *
 * 사용법:
 *   BENCHMARK_TARGET=docker tsx benchmark/load-test/run.ts
 *   BENCHMARK_TARGET=production tsx benchmark/load-test/run.ts
 */

import { runHttpLoadTest } from './http-load-test';
import { testConcurrentRequests } from './concurrent-requests';
import { testPageLoad, testDeviceScenarios } from './real-world-scenarios';
import { generateMarkdownReport } from '../reporters/markdown-reporter';
import type { BenchmarkTarget } from '../config/endpoints.config';

async function main() {
  const target = (process.env.BENCHMARK_TARGET as BenchmarkTarget) || 'docker';

  console.log('\n');
  console.log('🚀 Snapkit Load Testing System');
  console.log('='.repeat(60));
  console.log(`Target: ${target.toUpperCase()}`);
  console.log(`Started: ${new Date().toLocaleString()}`);
  console.log('='.repeat(60));

  try {
    // 1. HTTP 부하 테스트
    console.log('\n\n1️⃣  HTTP LOAD TEST');
    const httpResults = await runHttpLoadTest(target);

    // 2. 동시 요청 테스트
    console.log('\n\n2️⃣  CONCURRENT REQUESTS TEST');
    const concurrentResults = await testConcurrentRequests(target);

    // 3. 실제 시나리오 테스트
    console.log('\n\n3️⃣  REAL-WORLD SCENARIOS');
    const pageLoadResult = await testPageLoad(target);
    const deviceResults = await testDeviceScenarios(target);

    // 4. 리포트 생성
    console.log('\n\n4️⃣  GENERATING REPORT');
    const reportPath = generateMarkdownReport({
      target,
      httpResults,
      concurrentResults,
      pageLoadResult,
      deviceResults,
      timestamp: new Date().toISOString(),
    });

    console.log(`\n${'='.repeat(60)}`);
    console.log('✅ Load tests completed successfully!');
    console.log('='.repeat(60));
    console.log(`\n📄 Report saved to: ${reportPath}`);
    console.log(`\nView report:`);
    console.log(`  cat ${reportPath}`);
    console.log('');
  } catch (error) {
    console.error('\n❌ Load test failed:', error);
    process.exit(1);
  }
}

main();

/**
 * 실제 사용 시나리오 테스트
 *
 * 실제 웹사이트 사용 패턴을 시뮬레이션
 */

import {
  getTargetConfig,
  TEST_IMAGES,
  type BenchmarkTarget,
} from '../config/endpoints.config';

/**
 * 웹사이트 페이지 로드 시뮬레이션 (10개 이미지)
 */
export async function testPageLoad(
  target: BenchmarkTarget = 'docker',
): Promise<{ totalImages: number; duration: number; avgPerImage: number }> {
  const config = getTargetConfig(target);

  // 페이지당 10개 이미지: hero 1개 + 썸네일 9개
  const images = [
    `${TEST_IMAGES.large}?transform=w:1920,h:1080,format:webp`,
    ...Array(9)
      .fill(null)
      .map(
        (_, i) =>
          `${TEST_IMAGES.small}?transform=w:400,h:300,format:webp&v=${i}`,
      ),
  ];

  console.log(`\n${'='.repeat(60)}`);
  console.log('🌐 Page Load Scenario (10 images)');
  console.log('='.repeat(60));

  const start = Date.now();

  try {
    await Promise.all(
      images.map((path) =>
        fetch(`${config.baseUrl}${path}`).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r;
        }),
      ),
    );

    const duration = Date.now() - start;

    console.log(`\n  ✓ Total time: ${duration}ms`);
    console.log(`  ✓ Avg per image: ${(duration / 10).toFixed(2)}ms`);
    console.log(`  ✓ All images loaded successfully`);

    return { totalImages: 10, duration, avgPerImage: duration / 10 };
  } catch (error) {
    console.error(`  ❌ Failed: ${error}`);
    throw error;
  }
}

/**
 * 디바이스별 시나리오 테스트
 */
export async function testDeviceScenarios(
  target: BenchmarkTarget = 'docker',
): Promise<Array<{ name: string; duration: number; size: number }>> {
  const config = getTargetConfig(target);

  const scenarios = [
    { name: 'Mobile', transform: 'w:800,dpr:2,format:webp' },
    { name: 'Desktop', transform: 'w:1920,dpr:1,format:webp' },
    { name: 'Retina', transform: 'w:1920,dpr:3,format:webp' },
  ];

  console.log(`\n${'='.repeat(60)}`);
  console.log('📱 Device Scenarios');
  console.log('='.repeat(60));

  const results: Array<{ name: string; duration: number; size: number }> = [];

  for (const scenario of scenarios) {
    const url = `${config.baseUrl}${TEST_IMAGES.medium}?transform=${scenario.transform}`;

    try {
      const start = Date.now();
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const blob = await response.blob();
      const duration = Date.now() - start;
      const size = blob.size;

      console.log(`\n  ${scenario.name}:`);
      console.log(`    ✓ Time: ${duration}ms`);
      console.log(`    ✓ Size: ${(size / 1024).toFixed(2)} KB`);

      results.push({ name: scenario.name, duration, size });
    } catch (error) {
      console.error(`  ❌ ${scenario.name} failed: ${error}`);
    }
  }

  return results;
}

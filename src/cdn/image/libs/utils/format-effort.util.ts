/**
 * 이미지 포맷 변환 시 동적 effort 및 timeout 계산
 *
 * 대형 이미지의 WebP/AVIF 변환 시 타임아웃을 방지하기 위해
 * 픽셀 수에 따라 effort와 timeout을 동적으로 조정합니다.
 */

/**
 * 픽셀 수에 따른 동적 effort 계산
 *
 * @param pixels - 이미지 픽셀 수 (width * height)
 * @param format - 이미지 포맷 ('webp' | 'avif')
 * @returns effort 값 (2, 3, 또는 4)
 *
 * @remarks
 * - 100M+ 픽셀: effort 2 (최고 속도, 약간의 압축률 손실)
 * - 50M-100M 픽셀: effort 3 (균형)
 * - 50M 미만 픽셀: effort 4 (기본값, 속도와 품질의 균형)
 *
 * @example
 * // 16K 이미지 (268M pixels)
 * calculateDynamicEffort(16384 * 16384, 'webp'); // 2
 *
 * // 8K 이미지 (67M pixels)
 * calculateDynamicEffort(8192 * 8192, 'webp'); // 3
 *
 * // 4K 이미지 (16M pixels)
 * calculateDynamicEffort(4096 * 4096, 'webp'); // 4
 */
export function calculateDynamicEffort(
  pixels: number,

  _format: 'webp' | 'avif',
): number {
  // 100M 이상: effort 2 (최고 속도)
  if (pixels >= 100000000) {
    return 2;
  }

  // 50M ~ 100M: effort 3 (균형)
  if (pixels >= 50000000) {
    return 3;
  }

  // 50M 미만: effort 4 (기본값)
  return 4;
}

/**
 * 픽셀 수에 따른 동적 timeout 계산 (선형 보간)
 *
 * @param pixels - 이미지 픽셀 수 (width * height)
 * @returns timeout 값 (밀리초)
 *
 * @remarks
 * 기준점:
 * - 268M 픽셀 (16K): 90초
 * - 67M 픽셀 (8K): 45초
 * - 16M 픽셀 (4K): 30초
 *
 * 범위:
 * - 최소: 30초 (16M 픽셀 미만)
 * - 최대: 90초 (268M 픽셀 이상)
 * - 중간값: 선형 보간으로 계산
 *
 * @example
 * // 16K 이미지 (268M pixels)
 * calculateDynamicTimeout(268435456); // 90000ms (90초)
 *
 * // 8K 이미지 (67M pixels)
 * calculateDynamicTimeout(67108864); // 45000ms (45초)
 *
 * // 4K 이미지 (16M pixels)
 * calculateDynamicTimeout(16777216); // 30000ms (30초)
 *
 * // 12K 이미지 (150M pixels, 268M과 67M 사이)
 * calculateDynamicTimeout(150994944); // ~70000ms (70초)
 */
export function calculateDynamicTimeout(pixels: number): number {
  // 기준점 정의
  const REFERENCE_POINTS = [
    { pixels: 16777216, timeout: 30000 }, // 4K (16M pixels) → 30초
    { pixels: 67108864, timeout: 45000 }, // 8K (67M pixels) → 45초
    { pixels: 268435456, timeout: 90000 }, // 16K (268M pixels) → 90초
  ];

  // 최소값 미만: 30초
  if (pixels <= REFERENCE_POINTS[0].pixels) {
    return REFERENCE_POINTS[0].timeout;
  }

  // 최대값 이상: 90초
  if (pixels >= REFERENCE_POINTS[2].pixels) {
    return REFERENCE_POINTS[2].timeout;
  }

  // 선형 보간으로 중간값 계산
  for (let i = 0; i < REFERENCE_POINTS.length - 1; i++) {
    const lower = REFERENCE_POINTS[i];
    const upper = REFERENCE_POINTS[i + 1];

    if (pixels >= lower.pixels && pixels <= upper.pixels) {
      // 선형 보간 공식: y = y1 + (x - x1) * (y2 - y1) / (x2 - x1)
      const ratio = (pixels - lower.pixels) / (upper.pixels - lower.pixels);
      const timeout = lower.timeout + ratio * (upper.timeout - lower.timeout);

      return Math.round(timeout);
    }
  }

  // 기본값 (도달하지 않아야 함)
  return 30000;
}

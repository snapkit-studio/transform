/**
 * DPR(Device Pixel Ratio)을 적용한 실제 픽셀 크기 계산 및 제한 적용
 *
 * @param dimension - 원본 크기 (픽셀)
 * @param dpr - Device Pixel Ratio (1.0 ~ 4.0)
 * @param maxLimit - 최대 허용 크기 (픽셀)
 * @returns DPR이 적용되고 최대값으로 제한된 크기
 *
 * @example
 * ```typescript
 * // 기본 사용
 * calculateDprDimension(800, 2.0, 4096); // 1600
 *
 * // 최대값 제한 적용
 * calculateDprDimension(3000, 2.0, 4096); // 4096 (6000이 최대값으로 제한됨)
 * ```
 */
export function calculateDprDimension(
  dimension: number,
  dpr: number,
  maxLimit: number,
): number {
  const actualSize = Math.round(dimension * dpr);
  return Math.min(actualSize, maxLimit);
}

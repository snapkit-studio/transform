/**
 * 종횡비 문자열을 파싱
 *
 * @param ratio 종횡비 문자열 (예: "16-9", "1-1", "4-3")
 * @returns {width, height} 객체 또는 null (유효하지 않은 경우)
 *
 * @example
 * parseAspectRatio("16-9") // { width: 16, height: 9 }
 * parseAspectRatio("1-1")  // { width: 1, height: 1 }
 * parseAspectRatio("invalid") // null
 */
export function parseAspectRatio(
  ratio: string,
): { width: number; height: number } | null {
  const parts = ratio.split('-').map(parseFloat);

  // 정확히 2개의 값이어야 함
  if (parts.length !== 2) {
    return null;
  }

  // 모든 값이 숫자이고 양수여야 함
  if (parts.some((v) => isNaN(v) || v <= 0)) {
    return null;
  }

  const [width, height] = parts;

  // 극단적 비율 제한: 20:1 또는 1:20
  const aspectValue = width / height;
  if (aspectValue > 20 || aspectValue < 1 / 20) {
    return null;
  }

  return { width, height };
}

/**
 * 종횡비에 따라 높이 계산
 *
 * @param targetWidth 목표 너비 (픽셀)
 * @param aspectRatio 종횡비 문자열 (예: "16-9")
 * @returns 계산된 높이 (픽셀, 반올림됨) 또는 null (유효하지 않은 경우)
 *
 * @example
 * calculateHeight(1600, "16-9") // 900
 * calculateHeight(800, "1-1")   // 800
 * calculateHeight(800, "4-3")   // 600
 */
export function calculateHeight(
  targetWidth: number,
  aspectRatio: string,
): number | null {
  // width 검증
  if (!targetWidth || targetWidth <= 0) {
    return null;
  }

  // 종횡비 파싱
  const ratio = parseAspectRatio(aspectRatio);
  if (!ratio) {
    return null;
  }

  // 높이 계산: height = width / (aspectWidth / aspectHeight)
  const height = targetWidth / (ratio.width / ratio.height);

  // 정수로 반올림
  return Math.round(height);
}

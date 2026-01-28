export interface ExtractPercentParams {
  x: number; // 0-100 (%)
  y: number; // 0-100 (%)
  width: number; // 0-100 (%)
  height: number; // 0-100 (%)
}

export interface ExtractPixelParams {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * 백분율 기반 extract 파라미터를 검증합니다
 */
export function validateExtractPercent(
  extract: ExtractPercentParams,
): ExtractPercentParams {
  const validated = { ...extract };

  // 백분율 범위 검증 (0-100)
  validated.x = Math.max(0, Math.min(100, validated.x));
  validated.y = Math.max(0, Math.min(100, validated.y));
  validated.width = Math.max(0, Math.min(100, validated.width));
  validated.height = Math.max(0, Math.min(100, validated.height));

  // 영역이 이미지 경계를 넘지 않도록 검증
  if (validated.x + validated.width > 100) {
    validated.width = 100 - validated.x;
  }
  if (validated.y + validated.height > 100) {
    validated.height = 100 - validated.y;
  }

  return validated;
}

/**
 * 백분율 기반 extract 파라미터를 픽셀 기반으로 변환합니다
 */
export function convertPercentToPixels(
  extractPercent: ExtractPercentParams,
  imageWidth: number,
  imageHeight: number,
): ExtractPixelParams {
  const left = Math.round((extractPercent.x / 100) * imageWidth);
  const top = Math.round((extractPercent.y / 100) * imageHeight);
  const width = Math.round((extractPercent.width / 100) * imageWidth);
  const height = Math.round((extractPercent.height / 100) * imageHeight);

  return {
    left,
    top,
    width,
    height,
  };
}

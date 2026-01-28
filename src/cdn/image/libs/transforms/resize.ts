import { Metadata, Sharp } from 'sharp';
import { calculateHeight } from './aspect-ratio';
import { ResizeParam } from './types';

export function applyResize(
  sharp: Sharp,
  param: ResizeParam = {},
  metadata: Metadata,
): Sharp {
  const { width, height, percent, fit, aspectRatio, cropMode, gravity } = param;

  // 1. aspectRatio 처리 (ar이 있으면 h 무시)
  let finalWidth = width;
  let finalHeight = height;

  if (aspectRatio && width) {
    const calculatedHeight = calculateHeight(width, aspectRatio);
    if (calculatedHeight) {
      finalWidth = width;
      finalHeight = calculatedHeight; // h 파라미터 무시
    }
  }

  // 2. cropMode 우선 처리 (c > fit)
  if (cropMode && finalWidth && finalHeight) {
    if (cropMode === 'fill') {
      // c:fill - 영역을 완전히 채우기 + 업스케일 200% 제한
      if (!metadata.width || !metadata.height) return sharp;

      const maxWidth = metadata.width * 2;
      const maxHeight = metadata.height * 2;

      const limitedWidth = Math.min(finalWidth, maxWidth);
      const limitedHeight = Math.min(finalHeight, maxHeight);

      return sharp.resize({
        width: limitedWidth,
        height: limitedHeight,
        fit: 'cover',
        position: gravity || 'center',
        kernel: 'lanczos3',
      });
    }

    if (cropMode === 'limit') {
      // c:limit - 원본 크기 초과 시에만 축소, 업스케일 금지
      if (!metadata.width || !metadata.height) return sharp;

      // 원본이 목표보다 작으면 변환 안 함
      if (metadata.width <= finalWidth && metadata.height <= finalHeight) {
        return sharp;
      }

      return sharp.resize({
        width: finalWidth,
        height: finalHeight,
        fit: 'inside',
        withoutEnlargement: true,
      });
    }
  }

  // 3. 파라미터 없으면 원본
  if (!width && !height && !percent) return sharp;

  // 4. 기존 percent 로직
  if (width && height && percent) {
    if (!metadata.width || !metadata.height) return sharp;
    return sharp.resize({
      width: Math.round((width * metadata.width) / 100),
      height: Math.round((height * metadata.height) / 100),
      fit,
      background: param.background
        ? {
            r: param.background[0],
            g: param.background[1],
            b: param.background[2],
            alpha: param.background[3],
          }
        : undefined,
    });
  }

  // 5. 기존 fit 로직 (cropMode가 없을 때만)
  return sharp.resize({
    width: finalWidth ?? undefined,
    height: finalHeight ?? undefined,
    fit,
    background: param.background
      ? {
          r: param.background[0],
          g: param.background[1],
          b: param.background[2],
          alpha: param.background[3],
        }
      : undefined,
  });
}

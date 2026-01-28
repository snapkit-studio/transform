import { Metadata, Sharp } from 'sharp';
import { RegionParam } from './types';

/**
 * 이미지 리전(이미지의 일부분을 잘라내는 것을 의미) 처리
 */
export function applyRegion(
  sharp: Sharp,
  metadata: Metadata,
  region?: RegionParam,
): Sharp {
  if (!region) return sharp;
  if (region.percent) {
    if (!metadata.width || !metadata.height) return sharp;
    return sharp.extract({
      left: Math.round((region.x / 100) * metadata.width),
      top: Math.round((region.y / 100) * metadata.height),
      width: Math.round((region.width / 100) * metadata.width),
      height: Math.round((region.height / 100) * metadata.height),
    });
  }
  return sharp.extract({
    left: region.x,
    top: region.y,
    width: region.width,
    height: region.height,
  });
}

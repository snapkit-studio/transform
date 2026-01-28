import { Sharp } from 'sharp';
import { GrayscaleParam } from './types';

export function applyGrayscale(
  sharp: Sharp,
  param: GrayscaleParam = {},
): Sharp {
  let s = sharp;
  if (param.grayscale) {
    s = s.grayscale();
  }

  return s;
}

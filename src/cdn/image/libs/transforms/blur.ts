import { Sharp } from 'sharp';
import { BlurParam } from './types';

export function applyBlur(sharp: Sharp, param: BlurParam = {}): Sharp {
  let s = sharp;
  if (param.blur) {
    if (typeof param.blur === 'number') {
      s = s.blur(param.blur);
    }

    if (typeof param.blur === 'boolean' && param.blur === true) {
      s = s.blur();
    }
  }
  if (param.sharpen) {
    s = s.sharpen(param.sharpen);
  }
  return s;
}

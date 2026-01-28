import { Sharp } from 'sharp';
import { ColorParam } from './types';

export function applyColor(sharp: Sharp, param: ColorParam = {}): Sharp {
  let s = sharp;
  if (param.tint) {
    s = s.tint(param.tint);
  }
  if (param.negate) {
    s = s.negate();
  }
  if (param.normalize) {
    s = s.normalize();
  }
  return s;
}

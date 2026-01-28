import { Sharp } from 'sharp';

export interface RotationParam {
  rotate?: number;
  flip?: boolean;
  flop?: boolean;
}

export function applyRotation(sharp: Sharp, param: RotationParam = {}): Sharp {
  let s = sharp;
  if (param.rotate) {
    s = s.rotate(param.rotate);
  }
  if (param.flip) {
    s = s.flip();
  }
  if (param.flop) {
    s = s.flop();
  }
  return s;
}

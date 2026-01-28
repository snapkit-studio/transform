import { Sharp } from 'sharp';

import { ModulateParam } from './types';

export function applyModulate(sharp: Sharp, param: ModulateParam = {}) {
  if (param.brightness || param.hue || param.lightness || param.saturation) {
    sharp.modulate({
      brightness: param.brightness,
      hue: param.hue,
      lightness: param.lightness,
      saturation: param.saturation,
    });
  }

  return sharp;
}

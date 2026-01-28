import { Sharp } from 'sharp';
import { ThresholdParam } from './types';

export function applyThreshold(
  sharp: Sharp,
  param: ThresholdParam = {},
): Sharp {
  if (param.threshold !== undefined) {
    sharp = sharp.threshold(param.threshold);
  }
  return sharp;
}

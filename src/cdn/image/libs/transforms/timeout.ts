import { Sharp } from 'sharp';
import { TimeoutParam } from './types';

export function applyTimeout(sharp: Sharp, param: TimeoutParam = {}): Sharp {
  if (param.timeout) {
    return sharp.timeout({
      seconds: param.timeout,
    });
  }
  return sharp;
}

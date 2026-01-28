import { describe, expect, it, vi } from 'vitest';

import { Sharp } from 'sharp';
import { applyTimeout } from '../../transforms/timeout';

describe('applyTimeout 함수', () => {
  it('timeout 파라미터가 있을 때 sharp.timeout이 호출되는지 확인', () => {
    const mockSharp = {
      timeout: vi.fn().mockReturnThis(),
    };
    const param = { timeout: 5 };
    const result = applyTimeout(mockSharp as unknown as Sharp, param);
    expect(mockSharp.timeout).toHaveBeenCalledWith({ seconds: 5 });
    expect(result).toBe(mockSharp);
  });

  it('timeout 파라미터가 없을 때 sharp.timeout이 호출되지 않는지 확인', () => {
    const mockSharp = {
      timeout: vi.fn().mockReturnThis(),
    };
    const result = applyTimeout(mockSharp as unknown as Sharp, {});
    expect(mockSharp.timeout).not.toHaveBeenCalled();
    expect(result).toBe(mockSharp);
  });
});

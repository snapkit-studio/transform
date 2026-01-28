import { describe, expect, it, vi } from 'vitest';

import { Sharp } from 'sharp';
import { applyThreshold } from '../../transforms/threshold';

describe('applyThreshold 함수', () => {
  it('threshold 파라미터가 있을 때 sharp.threshold가 호출되는지 확인', () => {
    const mockSharp = {
      threshold: vi.fn().mockReturnThis(),
    };
    const param = { threshold: 128 };
    const result = applyThreshold(mockSharp as unknown as Sharp, param);
    expect(mockSharp.threshold).toHaveBeenCalledWith(128);
    expect(result).toBe(mockSharp);
  });

  it('threshold 파라미터가 없을 때 sharp.threshold가 호출되지 않는지 확인', () => {
    const mockSharp = {
      threshold: vi.fn().mockReturnThis(),
    };
    const result = applyThreshold(mockSharp as unknown as Sharp, {});
    expect(mockSharp.threshold).not.toHaveBeenCalled();
    expect(result).toBe(mockSharp);
  });
});

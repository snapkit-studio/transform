import { describe, expect, it, vi } from 'vitest';

import { Sharp } from 'sharp';
import { applyBlur } from '../../transforms/blur';

describe('applyBlur 함수', () => {
  it('blur와 sharpen이 모두 있을 때 각각 호출되는지 확인', () => {
    const mockSharp = {
      blur: vi.fn().mockReturnThis(),
      sharpen: vi.fn().mockReturnThis(),
    };
    const param = { blur: 2, sharpen: 1 };
    const result = applyBlur(mockSharp as unknown as Sharp, param);
    expect(mockSharp.blur).toHaveBeenCalledWith(2);
    expect(mockSharp.sharpen).toHaveBeenCalledWith(1);
    expect(result).toBe(mockSharp);
  });
});

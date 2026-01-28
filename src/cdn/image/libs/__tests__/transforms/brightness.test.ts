import { describe, expect, it, vi } from 'vitest';

import { Sharp } from 'sharp';
import { applyModulate } from '../../transforms/brightness';

describe('applyModulate 함수', () => {
  it('기본 파라미터로 sharp.modulate가 호출되는지 확인', () => {
    // sharp 인스턴스 mock
    const mockSharp = {
      modulate: vi.fn().mockReturnThis(),
    };
    const param = { brightness: 1.2 };
    const result = applyModulate(mockSharp as unknown as Sharp, param);
    expect(mockSharp.modulate).toHaveBeenCalledWith({
      brightness: 1.2,
      hue: undefined,
      lightness: undefined,
      saturation: undefined,
    });
    expect(result).toBe(mockSharp);
  });
});

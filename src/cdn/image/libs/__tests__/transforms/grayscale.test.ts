import { describe, expect, it, vi } from 'vitest';

import { Sharp } from 'sharp';
import { applyGrayscale } from '../../transforms/grayscale';

describe('applyGrayscale 함수', () => {
  it('grayscale 파라미터가 true일 때 sharp.grayscale이 호출되는지 확인', () => {
    const mockSharp = {
      grayscale: vi.fn().mockReturnThis(),
    };
    const param = { grayscale: true };
    const result = applyGrayscale(mockSharp as unknown as Sharp, param);
    expect(mockSharp.grayscale).toHaveBeenCalled();
    expect(result).toBe(mockSharp);
  });

  it('grayscale 파라미터가 없을 때 sharp.grayscale이 호출되지 않는지 확인', () => {
    const mockSharp = {
      grayscale: vi.fn().mockReturnThis(),
    };
    const result = applyGrayscale(mockSharp as unknown as Sharp, {});
    expect(mockSharp.grayscale).not.toHaveBeenCalled();
    expect(result).toBe(mockSharp);
  });
});

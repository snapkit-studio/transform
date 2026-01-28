import { Metadata, Sharp } from 'sharp';
import { describe, expect, it, vi } from 'vitest';

import { applyRegion } from '../../transforms/region';

describe('applyRegion 함수', () => {
  it('percent가 true일 때 extract가 올바르게 호출되는지 확인', () => {
    const mockSharp = {
      extract: vi.fn().mockReturnThis(),
    };
    const metadata = { width: 100, height: 100 } as Metadata;
    const region = { x: 10, y: 10, width: 20, height: 20, percent: true };
    applyRegion(mockSharp as unknown as Sharp, metadata, region);
    expect(mockSharp.extract).toHaveBeenCalled();
  });

  it('percent가 false일 때 extract가 올바르게 호출되는지 확인', () => {
    const mockSharp = {
      extract: vi.fn().mockReturnThis(),
    };
    const metadata = { width: 100, height: 100 } as Metadata;
    const region = { x: 10, y: 10, width: 20, height: 20 };
    applyRegion(mockSharp as unknown as Sharp, metadata, region);
    expect(mockSharp.extract).toHaveBeenCalledWith({
      left: 10,
      top: 10,
      width: 20,
      height: 20,
    });
  });
});

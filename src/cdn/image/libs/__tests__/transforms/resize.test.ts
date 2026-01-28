import { Metadata, Sharp } from 'sharp';
import { describe, expect, it, vi } from 'vitest';

import { applyResize } from '../../transforms/resize';

describe('applyResize 함수', () => {
  it('width, height, percent가 없을 때 resize가 호출되지 않는지 확인', () => {
    const mockSharp = {
      resize: vi.fn().mockReturnThis(),
    };
    const metadata = {} as Metadata;
    const result = applyResize(mockSharp as unknown as Sharp, {}, metadata);
    expect(mockSharp.resize).not.toHaveBeenCalled();
    expect(result).toBe(mockSharp);
  });

  it('퍼센트 리사이징이 올바르게 동작하는지 확인', () => {
    const mockSharp = {
      resize: vi.fn().mockReturnThis(),
    };
    const metadata = { width: 1000, height: 800 } as Metadata;
    const param = { width: 50, height: 50, percent: true };
    const result = applyResize(mockSharp as unknown as Sharp, param, metadata);
    expect(mockSharp.resize).toHaveBeenCalledWith({
      width: 500,
      height: 400,
    });
    expect(result).toBe(mockSharp);
  });

  it('일반 리사이징이 올바르게 동작하는지 확인', () => {
    const mockSharp = {
      resize: vi.fn().mockReturnThis(),
    };
    const metadata = {} as Metadata;
    const param = { width: 500, height: 400 };
    const result = applyResize(mockSharp as unknown as Sharp, param, metadata);
    expect(mockSharp.resize).toHaveBeenCalledWith({
      width: 500,
      height: 400,
    });
    expect(result).toBe(mockSharp);
  });

  it('배경색이 올바르게 적용되는지 확인', () => {
    const mockSharp = {
      resize: vi.fn().mockReturnThis(),
    };
    const metadata = { width: 1000, height: 800 } as Metadata;
    const param = {
      width: 50,
      height: 50,
      percent: true,
      background: [255, 0, 0, 1] as [number, number, number, number],
    };
    const result = applyResize(mockSharp as unknown as Sharp, param, metadata);
    expect(mockSharp.resize).toHaveBeenCalledWith({
      width: 500,
      height: 400,
      background: { r: 255, g: 0, b: 0, alpha: 1 },
    });
    expect(result).toBe(mockSharp);
  });

  describe('aspectRatio 파라미터', () => {
    it('ar과 width로 height를 자동 계산해야 함', () => {
      const mockSharp = {
        resize: vi.fn().mockReturnThis(),
      };
      const metadata = {} as Metadata;
      const param = { width: 1600, aspectRatio: '16-9' };
      const result = applyResize(
        mockSharp as unknown as Sharp,
        param,
        metadata,
      );

      expect(mockSharp.resize).toHaveBeenCalledWith({
        width: 1600,
        height: 900, // 16:9 비율
        fit: undefined,
        background: undefined,
      });
      expect(result).toBe(mockSharp);
    });

    it('ar이 있으면 h 파라미터를 무시해야 함', () => {
      const mockSharp = {
        resize: vi.fn().mockReturnThis(),
      };
      const metadata = {} as Metadata;
      const param = { width: 800, height: 600, aspectRatio: '16-9' };
      const result = applyResize(
        mockSharp as unknown as Sharp,
        param,
        metadata,
      );

      expect(mockSharp.resize).toHaveBeenCalledWith({
        width: 800,
        height: 450, // ar로 계산된 값, h:600 무시
        fit: undefined,
        background: undefined,
      });
      expect(result).toBe(mockSharp);
    });

    it('ar이 유효하지 않으면 기존 h 사용', () => {
      const mockSharp = {
        resize: vi.fn().mockReturnThis(),
      };
      const metadata = {} as Metadata;
      const param = { width: 800, height: 600, aspectRatio: 'invalid' };
      const result = applyResize(
        mockSharp as unknown as Sharp,
        param,
        metadata,
      );

      expect(mockSharp.resize).toHaveBeenCalledWith({
        width: 800,
        height: 600, // ar 실패 시 h 사용
        fit: undefined,
        background: undefined,
      });
      expect(result).toBe(mockSharp);
    });
  });

  describe('cropMode: fill', () => {
    it('c:fill은 cover fit + 업스케일 200% 제한', () => {
      const mockSharp = {
        resize: vi.fn().mockReturnThis(),
      };
      const metadata = { width: 400, height: 300 } as Metadata;
      const param = { width: 1000, height: 750, cropMode: 'fill' as const };
      const result = applyResize(
        mockSharp as unknown as Sharp,
        param,
        metadata,
      );

      // 400x300 원본을 1000x750로 요청 (250% 확대)
      // 200% 제한으로 800x600까지만 허용
      expect(mockSharp.resize).toHaveBeenCalledWith({
        width: 800, // 400 * 2
        height: 600, // 300 * 2
        fit: 'cover',
        position: 'center',
        kernel: 'lanczos3',
      });
      expect(result).toBe(mockSharp);
    });

    it('c:fill + gravity로 크롭 위치 제어', () => {
      const mockSharp = {
        resize: vi.fn().mockReturnThis(),
      };
      const metadata = { width: 1000, height: 800 } as Metadata;
      const param = {
        width: 800,
        height: 600,
        cropMode: 'fill' as const,
        gravity: 'north' as const,
      };
      const result = applyResize(
        mockSharp as unknown as Sharp,
        param,
        metadata,
      );

      expect(mockSharp.resize).toHaveBeenCalledWith({
        width: 800,
        height: 600,
        fit: 'cover',
        position: 'north',
        kernel: 'lanczos3',
      });
      expect(result).toBe(mockSharp);
    });
  });

  describe('cropMode: limit', () => {
    it('c:limit은 원본보다 작을 때 원본 유지', () => {
      const mockSharp = {
        resize: vi.fn().mockReturnThis(),
      };
      const metadata = { width: 400, height: 300 } as Metadata;
      const param = { width: 800, height: 600, cropMode: 'limit' as const };

      // 원본(400x300)이 목표(800x600)보다 작으므로 변환 안 함
      const result = applyResize(
        mockSharp as unknown as Sharp,
        param,
        metadata,
      );
      expect(mockSharp.resize).not.toHaveBeenCalled();
      expect(result).toBe(mockSharp);
    });

    it('c:limit은 원본 초과 시 종횡비 유지하며 축소', () => {
      const mockSharp = {
        resize: vi.fn().mockReturnThis(),
      };
      const metadata = { width: 1600, height: 900 } as Metadata;
      const param = { width: 800, height: 800, cropMode: 'limit' as const };
      const result = applyResize(
        mockSharp as unknown as Sharp,
        param,
        metadata,
      );

      // 1600x900을 800x800 안에 맞춤
      // 16:9 비율 유지하면 800x450
      expect(mockSharp.resize).toHaveBeenCalledWith({
        width: 800,
        height: 800,
        fit: 'inside',
        withoutEnlargement: true,
      });
      expect(result).toBe(mockSharp);
    });
  });

  describe('우선순위 처리', () => {
    it('c와 fit 모두 있으면 c 우선', () => {
      const mockSharp = {
        resize: vi.fn().mockReturnThis(),
      };
      const metadata = { width: 800, height: 600 } as Metadata;
      const param = {
        width: 400,
        height: 300,
        fit: 'contain' as const,
        cropMode: 'fill' as const,
      };
      const result = applyResize(
        mockSharp as unknown as Sharp,
        param,
        metadata,
      );

      // fit:contain이 아닌 cropMode:fill 적용
      expect(mockSharp.resize).toHaveBeenCalledWith({
        width: 400,
        height: 300,
        fit: 'cover', // fill은 cover로 변환
        position: 'center',
        kernel: 'lanczos3',
      });
      expect(result).toBe(mockSharp);
    });
  });
});

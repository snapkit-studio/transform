import { describe, expect, it } from 'vitest';
import {
  calculateDynamicEffort,
  calculateDynamicTimeout,
} from '../format-effort.util';

describe('calculateDynamicEffort', () => {
  describe('WebP 포맷 동적 effort 계산', () => {
    it('100M+ 픽셀일 때 effort 2를 반환해야 함', () => {
      // 16384x16384 = 268M pixels
      const result = calculateDynamicEffort(268435456, 'webp');
      expect(result).toBe(2);
    });

    it('정확히 100M 픽셀일 때 effort 2를 반환해야 함', () => {
      const result = calculateDynamicEffort(100000000, 'webp');
      expect(result).toBe(2);
    });

    it('50M-100M 픽셀일 때 effort 3을 반환해야 함', () => {
      // 8192x8192 = 67M pixels
      const result = calculateDynamicEffort(67108864, 'webp');
      expect(result).toBe(3);
    });

    it('정확히 50M 픽셀일 때 effort 3을 반환해야 함', () => {
      const result = calculateDynamicEffort(50000000, 'webp');
      expect(result).toBe(3);
    });

    it('50M 미만 픽셀일 때 effort 4를 반환해야 함', () => {
      // 4096x4096 = 16M pixels
      const result = calculateDynamicEffort(16777216, 'webp');
      expect(result).toBe(4);
    });

    it('매우 작은 이미지(1M 픽셀)일 때 effort 4를 반환해야 함', () => {
      const result = calculateDynamicEffort(1000000, 'webp');
      expect(result).toBe(4);
    });

    it('경계값 바로 위(100M+1)에서 effort 2를 반환해야 함', () => {
      const result = calculateDynamicEffort(100000001, 'webp');
      expect(result).toBe(2);
    });

    it('경계값 바로 아래(50M-1)에서 effort 4를 반환해야 함', () => {
      const result = calculateDynamicEffort(49999999, 'webp');
      expect(result).toBe(4);
    });
  });

  describe('AVIF 포맷 동적 effort 계산', () => {
    it('100M+ 픽셀일 때 effort 2를 반환해야 함', () => {
      const result = calculateDynamicEffort(268435456, 'avif');
      expect(result).toBe(2);
    });

    it('50M-100M 픽셀일 때 effort 3을 반환해야 함', () => {
      const result = calculateDynamicEffort(67108864, 'avif');
      expect(result).toBe(3);
    });

    it('50M 미만 픽셀일 때 effort 4를 반환해야 함', () => {
      const result = calculateDynamicEffort(16777216, 'avif');
      expect(result).toBe(4);
    });
  });

  describe('실제 사용 시나리오', () => {
    it('16K 이미지(268M)는 effort 2를 사용해야 함', () => {
      const pixels = 16384 * 16384; // 268435456
      expect(calculateDynamicEffort(pixels, 'webp')).toBe(2);
      expect(calculateDynamicEffort(pixels, 'avif')).toBe(2);
    });

    it('8K 이미지(67M)는 effort 3을 사용해야 함', () => {
      const pixels = 8192 * 8192; // 67108864
      expect(calculateDynamicEffort(pixels, 'webp')).toBe(3);
      expect(calculateDynamicEffort(pixels, 'avif')).toBe(3);
    });

    it('4K 이미지(16M)는 effort 4를 사용해야 함', () => {
      const pixels = 4096 * 4096; // 16777216
      expect(calculateDynamicEffort(pixels, 'webp')).toBe(4);
      expect(calculateDynamicEffort(pixels, 'avif')).toBe(4);
    });

    it('Full HD 이미지(2M)는 effort 4를 사용해야 함', () => {
      const pixels = 1920 * 1080; // 2073600
      expect(calculateDynamicEffort(pixels, 'webp')).toBe(4);
      expect(calculateDynamicEffort(pixels, 'avif')).toBe(4);
    });

    it('사용자 요청 이미지(1098x14004 = 15M)는 effort 4를 사용해야 함', () => {
      const pixels = 1098 * 14004; // 15376392
      expect(calculateDynamicEffort(pixels, 'webp')).toBe(4);
      expect(calculateDynamicEffort(pixels, 'avif')).toBe(4);
    });
  });
});

describe('calculateDynamicTimeout', () => {
  describe('기준점 타임아웃 계산', () => {
    it('268M 픽셀일 때 90초를 반환해야 함', () => {
      const result = calculateDynamicTimeout(268435456);
      expect(result).toBe(90000);
    });

    it('67M 픽셀일 때 45초를 반환해야 함', () => {
      const result = calculateDynamicTimeout(67108864);
      expect(result).toBe(45000);
    });

    it('16M 픽셀일 때 30초를 반환해야 함', () => {
      const result = calculateDynamicTimeout(16777216);
      expect(result).toBe(30000);
    });
  });

  describe('선형 보간 타임아웃 계산', () => {
    it('134M 픽셀(268M과 67M 중간)일 때 약 60초를 반환해야 함', () => {
      // 268M ~ 67M 범위: 90s ~ 45s
      // ratio = (134M - 67M) / (268M - 67M) = 67M / 201M = 0.333
      // timeout = 45000 + 0.333 * 45000 = 60000ms
      const pixels = 134217728; // (268M + 67M) / 2
      const result = calculateDynamicTimeout(pixels);
      expect(result).toBeGreaterThanOrEqual(59500);
      expect(result).toBeLessThanOrEqual(60500);
    });

    it('41M 픽셀(67M과 16M 중간)일 때 약 37초를 반환해야 함', () => {
      // 67M ~ 16M 범위: 45s ~ 30s
      // 41.5M은 정확히 중간이므로 37.5s
      const pixels = 41943040; // (67M + 16M) / 2
      const result = calculateDynamicTimeout(pixels);
      expect(result).toBeGreaterThanOrEqual(37000);
      expect(result).toBeLessThanOrEqual(38000);
    });

    it('200M 픽셀(268M과 67M 사이)일 때 74~75초를 반환해야 함', () => {
      // ratio = (200M - 67M) / (268M - 67M) = 133M / 201M = 0.6616
      // timeout = 45000 + 0.6616 * 45000 = 74772ms
      const result = calculateDynamicTimeout(200000000);
      expect(result).toBeGreaterThanOrEqual(74000);
      expect(result).toBeLessThanOrEqual(75500);
    });

    it('30M 픽셀(67M과 16M 사이)일 때 32~34초를 반환해야 함', () => {
      const result = calculateDynamicTimeout(30000000);
      expect(result).toBeGreaterThanOrEqual(32000);
      expect(result).toBeLessThanOrEqual(34000);
    });
  });

  describe('실제 사용 시나리오', () => {
    it('16K 이미지(268M)는 90초 타임아웃을 사용해야 함', () => {
      const pixels = 16384 * 16384;
      expect(calculateDynamicTimeout(pixels)).toBe(90000);
    });

    it('8K 이미지(67M)는 45초 타임아웃을 사용해야 함', () => {
      const pixels = 8192 * 8192;
      expect(calculateDynamicTimeout(pixels)).toBe(45000);
    });

    it('4K 이미지(16M)는 30초 타임아웃을 사용해야 함', () => {
      const pixels = 4096 * 4096;
      expect(calculateDynamicTimeout(pixels)).toBe(30000);
    });

    it('Full HD 이미지(2M)는 30초 타임아웃을 사용해야 함', () => {
      const pixels = 1920 * 1080;
      expect(calculateDynamicTimeout(pixels)).toBe(30000);
    });

    it('사용자 요청 이미지(1098x14004 = 15M)는 30초 타임아웃을 사용해야 함', () => {
      const pixels = 1098 * 14004;
      expect(calculateDynamicTimeout(pixels)).toBe(30000);
    });

    it('12K 이미지(150M)는 63~65초 타임아웃을 사용해야 함', () => {
      // 12288 * 12288 = 150994944 pixels
      // ratio = (150994944 - 67108864) / (268435456 - 67108864) = 0.416
      // timeout = 45000 + 0.416 * 45000 = 63720ms
      const pixels = 12288 * 12288; // 150994944
      const result = calculateDynamicTimeout(pixels);
      expect(result).toBeGreaterThanOrEqual(63000);
      expect(result).toBeLessThanOrEqual(65000);
    });
  });

  describe('경계값 처리', () => {
    it('최대값을 초과하는 픽셀 수는 90초로 제한되어야 함', () => {
      const result = calculateDynamicTimeout(500000000); // 268M 초과
      expect(result).toBe(90000);
    });

    it('최소값 미만의 픽셀 수는 30초로 제한되어야 함', () => {
      const result = calculateDynamicTimeout(1000000); // 16M 미만
      expect(result).toBe(30000);
    });

    it('0 픽셀일 때 30초를 반환해야 함', () => {
      const result = calculateDynamicTimeout(0);
      expect(result).toBe(30000);
    });

    it('음수 픽셀일 때 30초를 반환해야 함', () => {
      const result = calculateDynamicTimeout(-1000);
      expect(result).toBe(30000);
    });
  });

  describe('타임아웃 값의 단조성 검증', () => {
    it('픽셀 수가 증가하면 타임아웃도 증가해야 함', () => {
      const timeout1 = calculateDynamicTimeout(20000000);
      const timeout2 = calculateDynamicTimeout(40000000);
      const timeout3 = calculateDynamicTimeout(100000000);
      const timeout4 = calculateDynamicTimeout(200000000);

      expect(timeout2).toBeGreaterThanOrEqual(timeout1);
      expect(timeout3).toBeGreaterThanOrEqual(timeout2);
      expect(timeout4).toBeGreaterThanOrEqual(timeout3);
    });
  });
});

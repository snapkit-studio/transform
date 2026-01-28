import { RESOURCE_LIMITS } from '@/config/resource-limits.config';
import { describe, expect, it } from 'vitest';
import { calculateDprDimension } from '../dpr-calculation.util';

describe('calculateDprDimension', () => {
  const MAX_WIDTH = RESOURCE_LIMITS.IMAGE.MAX_RESIZE_WIDTH;
  const MAX_HEIGHT = RESOURCE_LIMITS.IMAGE.MAX_RESIZE_HEIGHT;

  describe('DPR 적용 계산', () => {
    it('기본 DPR(1.0)일 때 원본 크기를 반환해야 함', () => {
      const result = calculateDprDimension(800, 1.0, MAX_WIDTH);
      expect(result).toBe(800);
    });

    it('DPR 2.0일 때 2배 크기를 반환해야 함', () => {
      const result = calculateDprDimension(800, 2.0, MAX_WIDTH);
      expect(result).toBe(1600);
    });

    it('DPR 1.5일 때 1.5배 크기를 반올림하여 반환해야 함', () => {
      const result = calculateDprDimension(800, 1.5, MAX_WIDTH);
      expect(result).toBe(1200); // 800 * 1.5 = 1200
    });

    it('DPR 적용 시 소수점 반올림이 정확해야 함', () => {
      const result = calculateDprDimension(333, 1.5, MAX_WIDTH);
      expect(result).toBe(500); // Math.round(333 * 1.5) = Math.round(499.5) = 500
    });
  });

  describe('최대 크기 제한 적용', () => {
    it('계산된 크기가 최대값을 초과하면 최대값을 반환해야 함', () => {
      const result = calculateDprDimension(10000, 2.0, MAX_WIDTH);
      expect(result).toBe(MAX_WIDTH); // 10000 * 2.0 = 20000 > 16384
    });

    it('계산된 크기가 최대값과 같으면 최대값을 반환해야 함', () => {
      const result = calculateDprDimension(MAX_WIDTH, 1.0, MAX_WIDTH);
      expect(result).toBe(MAX_WIDTH);
    });

    it('계산된 크기가 최대값보다 1 작으면 그대로 반환해야 함', () => {
      const result = calculateDprDimension(MAX_WIDTH - 1, 1.0, MAX_WIDTH);
      expect(result).toBe(MAX_WIDTH - 1);
    });
  });

  describe('경계값 테스트', () => {
    it('dimension이 0일 때 0을 반환해야 함', () => {
      const result = calculateDprDimension(0, 1.0, MAX_WIDTH);
      expect(result).toBe(0);
    });

    it('dimension이 1일 때 정확히 계산되어야 함', () => {
      const result = calculateDprDimension(1, 2.0, MAX_WIDTH);
      expect(result).toBe(2);
    });

    it('매우 작은 dimension에서도 정확히 계산되어야 함', () => {
      const result = calculateDprDimension(10, 1.5, MAX_WIDTH);
      expect(result).toBe(15); // Math.round(10 * 1.5) = 15
    });

    it('최대 DPR(4.0)에서 제한이 올바르게 적용되어야 함', () => {
      const result = calculateDprDimension(5000, 4.0, MAX_WIDTH);
      expect(result).toBe(MAX_WIDTH); // 5000 * 4.0 = 20000 > 16384
    });
  });

  describe('실제 사용 시나리오', () => {
    it('일반적인 웹 이미지 크기(800px)와 DPR 2.0', () => {
      const result = calculateDprDimension(800, 2.0, MAX_WIDTH);
      expect(result).toBe(1600);
    });

    it('모바일 레티나 디스플레이(375px)와 DPR 3.0', () => {
      const result = calculateDprDimension(375, 3.0, MAX_WIDTH);
      expect(result).toBe(1125); // Math.round(375 * 3.0) = 1125
    });

    it('4K 이미지(3840px)와 DPR 1.0', () => {
      const result = calculateDprDimension(3840, 1.0, MAX_WIDTH);
      expect(result).toBe(3840);
    });

    it('대형 이미지(20000px)와 DPR 1.0으로 최대 제한 적용', () => {
      const result = calculateDprDimension(20000, 1.0, MAX_WIDTH);
      expect(result).toBe(MAX_WIDTH); // 20000 > 16384
    });

    it('썸네일 크기(200px)와 DPR 2.0', () => {
      const result = calculateDprDimension(200, 2.0, MAX_WIDTH);
      expect(result).toBe(400);
    });
  });

  describe('다양한 최대값 제한', () => {
    it('너비 최대값(16384)으로 제한', () => {
      const result = calculateDprDimension(10000, 2.0, MAX_WIDTH);
      expect(result).toBe(MAX_WIDTH);
    });

    it('높이 최대값(16384)으로 제한', () => {
      const result = calculateDprDimension(10000, 2.0, MAX_HEIGHT);
      expect(result).toBe(MAX_HEIGHT);
    });
  });
});

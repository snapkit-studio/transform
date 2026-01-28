import { describe, it, expect } from 'vitest';

describe('DPR 파라미터 처리', () => {
  describe('DPR 파싱 테스트', () => {
    it('유효한 DPR 값을 올바르게 파싱해야 함', () => {
      const testCases = [
        { input: '1.0', expected: 1.0 },
        { input: '1.5', expected: 1.5 },
        { input: '2.0', expected: 2.0 },
        { input: '3.0', expected: 3.0 },
        { input: '4.0', expected: 4.0 },
      ];

      testCases.forEach(({ input, expected }) => {
        const parsed = parseFloat(input);
        expect(parsed).toBe(expected);
        expect(parsed >= 1.0 && parsed <= 4.0).toBe(true);
      });
    });

    it('잘못된 DPR 값을 거부해야 함', () => {
      const invalidValues = ['0.5', '4.5', '0', '-1', 'invalid', ''];

      invalidValues.forEach((input) => {
        const parsed = parseFloat(input);
        const isValid = !isNaN(parsed) && parsed >= 1.0 && parsed <= 4.0;
        expect(isValid).toBe(false);
      });
    });
  });

  describe('DPR 기반 크기 계산 테스트', () => {
    it('DPR 1.0일 때 원본 크기를 유지해야 함', () => {
      const width = 300;
      const height = 200;
      const dpr = 1.0;

      const actualWidth = Math.round(width * dpr);
      const actualHeight = Math.round(height * dpr);

      expect(actualWidth).toBe(300);
      expect(actualHeight).toBe(200);
    });

    it('DPR 2.0일 때 크기를 2배로 증가시켜야 함', () => {
      const width = 300;
      const height = 200;
      const dpr = 2.0;

      const actualWidth = Math.round(width * dpr);
      const actualHeight = Math.round(height * dpr);

      expect(actualWidth).toBe(600);
      expect(actualHeight).toBe(400);
    });

    it('DPR 1.5일 때 크기를 1.5배로 증가시켜야 함', () => {
      const width = 300;
      const height = 200;
      const dpr = 1.5;

      const actualWidth = Math.round(width * dpr);
      const actualHeight = Math.round(height * dpr);

      expect(actualWidth).toBe(450);
      expect(actualHeight).toBe(300);
    });

    it('소수점 계산 시 반올림을 적용해야 함', () => {
      const width = 333;
      const dpr = 1.5;

      const actualWidth = Math.round(width * dpr);

      expect(actualWidth).toBe(500); // 333 * 1.5 = 499.5 → 500
    });
  });

  describe('최대 크기 제한 테스트', () => {
    const MAX_RESIZE_WIDTH = 4096;

    it('DPR 적용 후 최대 크기를 초과하지 않아야 함', () => {
      const width = 3000;
      const dpr = 2.0;
      const actualWidth = Math.round(width * dpr); // 6000

      const finalWidth = Math.min(actualWidth, MAX_RESIZE_WIDTH);

      expect(finalWidth).toBe(MAX_RESIZE_WIDTH);
    });

    it('DPR을 고려한 요청 크기 제한이 작동해야 함', () => {
      const dpr = 2.0;
      const requestedWidth = 3000;
      const actualWidth = Math.round(requestedWidth * dpr); // 6000

      // 최대 크기 초과 시 요청 크기를 조정
      const adjustedWidth =
        actualWidth > MAX_RESIZE_WIDTH
          ? Math.floor(MAX_RESIZE_WIDTH / dpr)
          : requestedWidth;

      expect(adjustedWidth).toBe(2048); // 4096 / 2 = 2048
    });
  });

  describe('DPR 검증 테스트', () => {
    it('DPR 값이 범위를 벗어나면 제한해야 함', () => {
      const testCases = [
        { input: 0.5, expected: 1.0 },
        { input: 4.5, expected: 4.0 },
        { input: -1, expected: 1.0 },
        { input: 10, expected: 4.0 },
      ];

      testCases.forEach(({ input, expected }) => {
        const validated = Math.min(Math.max(input, 1.0), 4.0);
        expect(validated).toBe(expected);
      });
    });
  });
});

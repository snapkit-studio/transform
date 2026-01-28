import { describe, it, expect } from 'vitest';
import {
  parseAspectRatio,
  calculateHeight,
} from '../../transforms/aspect-ratio';

describe('Aspect Ratio 유틸리티', () => {
  describe('parseAspectRatio', () => {
    it('16-9 비율을 파싱해야 함', () => {
      const result = parseAspectRatio('16-9');
      expect(result).toEqual({ width: 16, height: 9 });
    });

    it('1-1 정사각형 비율', () => {
      const result = parseAspectRatio('1-1');
      expect(result).toEqual({ width: 1, height: 1 });
    });

    it('4-3 표준 비율', () => {
      const result = parseAspectRatio('4-3');
      expect(result).toEqual({ width: 4, height: 3 });
    });

    it('21-9 와이드 비율', () => {
      const result = parseAspectRatio('21-9');
      expect(result).toEqual({ width: 21, height: 9 });
    });

    it('소수점 비율 지원: 1.5-1', () => {
      const result = parseAspectRatio('1.5-1');
      expect(result).toEqual({ width: 1.5, height: 1 });
    });

    it('하이픈 없는 형식은 null 반환', () => {
      const result = parseAspectRatio('16');
      expect(result).toBeNull();
    });

    it('3개 값은 null 반환', () => {
      const result = parseAspectRatio('16-9-1');
      expect(result).toBeNull();
    });

    it('문자 포함 시 null 반환', () => {
      const result = parseAspectRatio('abc-def');
      expect(result).toBeNull();
    });

    it('음수 비율은 null 반환', () => {
      const result = parseAspectRatio('-16-9');
      expect(result).toBeNull();
    });

    it('0 값은 null 반환', () => {
      const result = parseAspectRatio('0-9');
      expect(result).toBeNull();
    });

    it('극단적 비율 제한: 21-1은 허용 (20:1 제한)', () => {
      const result = parseAspectRatio('20-1');
      expect(result).toEqual({ width: 20, height: 1 });
    });

    it('극단적 비율 제한: 21-1은 null (20:1 초과)', () => {
      const result = parseAspectRatio('21-1');
      expect(result).toBeNull();
    });

    it('극단적 비율 제한: 1-20은 허용', () => {
      const result = parseAspectRatio('1-20');
      expect(result).toEqual({ width: 1, height: 20 });
    });

    it('극단적 비율 제한: 1-21은 null', () => {
      const result = parseAspectRatio('1-21');
      expect(result).toBeNull();
    });
  });

  describe('calculateHeight', () => {
    it('16-9 비율로 높이를 계산해야 함', () => {
      const result = calculateHeight(1600, '16-9');
      expect(result).toBe(900);
    });

    it('1-1 정사각형 비율', () => {
      const result = calculateHeight(800, '1-1');
      expect(result).toBe(800);
    });

    it('4-3 표준 비율', () => {
      const result = calculateHeight(800, '4-3');
      expect(result).toBe(600);
    });

    it('21-9 와이드 비율', () => {
      const result = calculateHeight(2100, '21-9');
      expect(result).toBe(900);
    });

    it('소수점 비율: 1.5-1', () => {
      const result = calculateHeight(900, '1.5-1');
      expect(result).toBe(600);
    });

    it('소수점 결과는 반올림', () => {
      // 16:9 = 1.777...
      const result = calculateHeight(1000, '16-9');
      expect(result).toBe(563); // 1000 / 1.777... = 562.5 → 563
    });

    it('잘못된 형식은 null 반환', () => {
      expect(calculateHeight(800, '16')).toBeNull();
      expect(calculateHeight(800, 'abc-def')).toBeNull();
      expect(calculateHeight(800, '21-1')).toBeNull(); // 극단적 비율
    });

    it('width 0은 null 반환', () => {
      const result = calculateHeight(0, '16-9');
      expect(result).toBeNull();
    });

    it('음수 width는 null 반환', () => {
      const result = calculateHeight(-100, '16-9');
      expect(result).toBeNull();
    });
  });
});

import { describe, it, expect } from 'vitest';
import { IconTransformParser } from '../icon-transform-parser';

describe('IconTransformParser', () => {
  const parser = new IconTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ url: 'https://example.com/icon.svg' });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Boolean 파라미터 파싱', () => {
    it('optimize를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'optimize' });
      expect(result.optimize).toBe(true);
    });

    it('minify를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'minify' });
      expect(result.minify).toBe(true);
    });

    it('removeMetadata를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'removeMetadata' });
      expect(result.removeMetadata).toBe(true);
    });

    it('여러 Boolean 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'optimize,minify,removeMetadata',
      });
      expect(result).toEqual({
        optimize: true,
        minify: true,
        removeMetadata: true,
      });
    });
  });

  describe('Size 파라미터 파싱', () => {
    it('size:24를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'size:24' });
      expect(result.size).toBe(24);
    });

    it('size:512를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'size:512' });
      expect(result.size).toBe(512);
    });

    it('size:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'size:0' });
      expect(result.size).toBeUndefined();
    });

    it('size:3000(범위 초과)은 무시해야 함', () => {
      const result = parser.parse({ transform: 'size:3000' });
      expect(result.size).toBeUndefined();
    });

    it('음수 size는 무시해야 함', () => {
      const result = parser.parse({ transform: 'size:-24' });
      expect(result.size).toBeUndefined();
    });

    it('잘못된 size(NaN)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'size:abc' });
      expect(result.size).toBeUndefined();
    });
  });

  describe('Width/Height 파라미터 파싱', () => {
    it('width:800을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'width:800' });
      expect(result.width).toBe(800);
    });

    it('w:800을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'w:800' });
      expect(result.width).toBe(800);
    });

    it('height:600을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'height:600' });
      expect(result.height).toBe(600);
    });

    it('h:600을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'h:600' });
      expect(result.height).toBe(600);
    });

    it('width와 height를 동시에 파싱해야 함', () => {
      const result = parser.parse({ transform: 'w:800,h:600' });
      expect(result).toEqual({
        width: 800,
        height: 600,
      });
    });

    it('width:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'width:0' });
      expect(result.width).toBeUndefined();
    });

    it('width:3000(범위 초과)은 무시해야 함', () => {
      const result = parser.parse({ transform: 'width:3000' });
      expect(result.width).toBeUndefined();
    });
  });

  describe('DPR 파라미터 파싱', () => {
    it('dpr:1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpr:1' });
      expect(result.dpr).toBe(1);
    });

    it('dpr:2를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpr:2' });
      expect(result.dpr).toBe(2);
    });

    it('dpr:3을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpr:3' });
      expect(result.dpr).toBe(3);
    });

    it('dpr:1.5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpr:1.5' });
      expect(result.dpr).toBe(1.5);
    });

    it('dpr:0.5(범위 미만)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'dpr:0.5' });
      expect(result.dpr).toBeUndefined();
    });

    it('dpr:5(범위 초과)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'dpr:5' });
      expect(result.dpr).toBeUndefined();
    });
  });

  describe('Color 파라미터 파싱', () => {
    it('color:#ffffff를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'color:#ffffff' });
      expect(result.color).toBe('#ffffff');
    });

    it('color:#fff를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'color:#fff' });
      expect(result.color).toBe('#fff');
    });

    it('color:primary를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'color:primary' });
      expect(result.color).toBe('primary');
    });

    it('color:black을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'color:black' });
      expect(result.color).toBe('black');
    });

    it('잘못된 color는 무시해야 함', () => {
      const result = parser.parse({ transform: 'color:invalid123' });
      expect(result.color).toBeUndefined();
    });
  });

  describe('Fill 파라미터 파싱', () => {
    it('fill:#000000을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fill:#000000' });
      expect(result.fill).toBe('#000000');
    });

    it('fill:none을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fill:none' });
      expect(result.fill).toBe('none');
    });

    it('fill:red를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fill:red' });
      expect(result.fill).toBe('red');
    });
  });

  describe('Stroke 파라미터 파싱', () => {
    it('stroke:#ff0000을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'stroke:#ff0000' });
      expect(result.stroke).toBe('#ff0000');
    });

    it('stroke:blue를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'stroke:blue' });
      expect(result.stroke).toBe('blue');
    });

    it('잘못된 stroke는 무시해야 함', () => {
      const result = parser.parse({ transform: 'stroke:invalid' });
      expect(result.stroke).toBeUndefined();
    });
  });

  describe('StrokeWidth 파라미터 파싱', () => {
    it('strokeWidth:2를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'strokeWidth:2' });
      expect(result.strokeWidth).toBe(2);
    });

    it('strokeWidth:1.5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'strokeWidth:1.5' });
      expect(result.strokeWidth).toBe(1.5);
    });

    it('strokeWidth:0.5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'strokeWidth:0.5' });
      expect(result.strokeWidth).toBe(0.5);
    });

    it('strokeWidth:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'strokeWidth:0' });
      expect(result.strokeWidth).toBeUndefined();
    });

    it('strokeWidth:15(범위 초과)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'strokeWidth:15' });
      expect(result.strokeWidth).toBeUndefined();
    });
  });

  describe('ViewBox 파라미터 파싱', () => {
    it('viewBox:0-0-24-24를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'viewBox:0-0-24-24' });
      expect(result.viewBox).toBe('0-0-24-24');
    });

    it('viewBox:10-10-100-100을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'viewBox:10-10-100-100' });
      expect(result.viewBox).toBe('10-10-100-100');
    });

    it('잘못된 viewBox(3개 파라미터)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'viewBox:0-0-24' });
      expect(result.viewBox).toBeUndefined();
    });

    it('잘못된 viewBox(문자 포함)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'viewBox:a-b-c-d' });
      expect(result.viewBox).toBeUndefined();
    });
  });

  describe('Format 파라미터 파싱', () => {
    it('format:svg를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:svg' });
      expect(result.format).toBe('svg');
    });

    it('format:png를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:png' });
      expect(result.format).toBe('png');
    });

    it('format:webp를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:webp' });
      expect(result.format).toBe('webp');
    });

    it('format:avif를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:avif' });
      expect(result.format).toBe('avif');
    });

    it('format:datauri를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:datauri' });
      expect(result.format).toBe('datauri');
    });

    it('잘못된 format은 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:jpg' });
      expect(result.format).toBeUndefined();
    });
  });

  describe('Quality 파라미터 파싱', () => {
    it('quality:85를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:85' });
      expect(result.quality).toBe(85);
    });

    it('quality:100을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:100' });
      expect(result.quality).toBe(100);
    });

    it('quality:1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:1' });
      expect(result.quality).toBe(1);
    });

    it('quality:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:0' });
      expect(result.quality).toBeUndefined();
    });

    it('quality:101(범위 초과)은 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:101' });
      expect(result.quality).toBeUndefined();
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('기본 아이콘 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'size:24,color:primary,optimize',
      });
      expect(result).toEqual({
        size: 24,
        color: 'primary',
        optimize: true,
      });
    });

    it('다크 모드 아이콘 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'size:24,color:#ffffff,optimize,minify',
      });
      expect(result).toEqual({
        size: 24,
        color: '#ffffff',
        optimize: true,
        minify: true,
      });
    });

    it('PNG 변환 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:png,size:512,dpr:2,quality:100',
      });
      expect(result).toEqual({
        format: 'png',
        size: 512,
        dpr: 2,
        quality: 100,
      });
    });

    it('Outline 아이콘 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'fill:none,stroke:#000000,strokeWidth:2,size:24',
      });
      expect(result).toEqual({
        fill: 'none',
        stroke: '#000000',
        strokeWidth: 2,
        size: 24,
      });
    });

    it('복잡한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'size:32,color:#ff0000,viewBox:0-0-24-24,format:webp,quality:90,optimize,minify,removeMetadata',
      });
      expect(result).toEqual({
        size: 32,
        color: '#ff0000',
        viewBox: '0-0-24-24',
        format: 'webp',
        quality: 90,
        optimize: true,
        minify: true,
        removeMetadata: true,
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'size:24, color:primary, optimize',
      });
      expect(result).toEqual({
        size: 24,
        color: 'primary',
        optimize: true,
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'size:24,invalid:value,color:primary,format:jpg,optimize,size:3000',
      });
      expect(result).toEqual({
        size: 24,
        color: 'primary',
        optimize: true,
      });
    });
  });

  describe('실제 사용 사례', () => {
    it('반응형 모바일 아이콘', () => {
      const result = parser.parse({ transform: 'size:16,optimize' });
      expect(result).toEqual({
        size: 16,
        optimize: true,
      });
    });

    it('Retina 디스플레이 대응', () => {
      const result = parser.parse({
        transform: 'size:24,dpr:2,format:png',
      });
      expect(result).toEqual({
        size: 24,
        dpr: 2,
        format: 'png',
      });
    });

    it('PWA 매니페스트 아이콘', () => {
      const result = parser.parse({
        transform: 'format:png,size:192,quality:100',
      });
      expect(result).toEqual({
        format: 'png',
        size: 192,
        quality: 100,
      });
    });

    it('디자인 시스템 ViewBox 조정', () => {
      const result = parser.parse({
        transform: 'size:20,viewBox:0-0-24-24,optimize',
      });
      expect(result).toEqual({
        size: 20,
        viewBox: '0-0-24-24',
        optimize: true,
      });
    });

    it('모바일 최적화', () => {
      const result = parser.parse({
        transform: 'optimize,minify,removeMetadata,size:16',
      });
      expect(result).toEqual({
        optimize: true,
        minify: true,
        removeMetadata: true,
        size: 16,
      });
    });
  });

  describe('엣지 케이스', () => {
    it('알 수 없는 키는 무시해야 함', () => {
      const result = parser.parse({ transform: 'unknown:value' });
      expect(result).toEqual({});
    });

    it('빈 값은 무시해야 함', () => {
      const result = parser.parse({ transform: 'size:' });
      expect(result.size).toBeUndefined();
    });

    it('콜론만 있는 경우 무시해야 함', () => {
      const result = parser.parse({ transform: ':' });
      expect(result).toEqual({});
    });

    it('연속된 콤마는 무시해야 함', () => {
      const result = parser.parse({ transform: 'size:24,,color:primary' });
      expect(result).toEqual({
        size: 24,
        color: 'primary',
      });
    });

    it('중복 파라미터는 마지막 값을 사용해야 함', () => {
      const result = parser.parse({ transform: 'size:16,size:24,size:32' });
      expect(result.size).toBe(32);
    });
  });
});

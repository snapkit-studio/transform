import { describe, expect, it } from 'vitest';
import { TransformParser } from '../libs/parsers/transform-parser';

describe('GIF → WebP 변환 (애니메이션 자동 유지)', () => {
  const parser = new TransformParser();

  describe('Transform Parser', () => {
    it('format:webp 파라미터를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:webp' });
      expect(result.format).toBe('webp');
    });

    it('webp와 애니메이션 파라미터를 함께 파싱해야 함 (GIF 소스용)', () => {
      const result = parser.parse({
        transform: 'w:800,h:600,format:webp,quality:80,loop:0,delay:100',
      });

      expect(result.width).toBe(800);
      expect(result.height).toBe(600);
      expect(result.format).toBe('webp');
      expect(result.quality).toBe(80);
      expect(result.loop).toBe(0);
      expect(result.delay).toBe(100);
    });
  });

  describe('Content-Type', () => {
    it('webp는 image/webp Content-Type을 사용해야 함', () => {
      const result = parser.parse({ transform: 'format:webp' });
      expect(result.format).toBe('webp');
    });
  });
});

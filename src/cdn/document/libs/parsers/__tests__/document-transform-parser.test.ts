import { describe, it, expect } from 'vitest';
import { DocumentTransformParser } from '../document-transform-parser';

describe('DocumentTransformParser', () => {
  const parser = new DocumentTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ url: 'https://example.com/document.pdf' });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Boolean 파라미터 파싱', () => {
    it('thumbnail을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'thumbnail' });
      expect(result.thumbnail).toBe(true);
    });
  });

  describe('Format 파라미터 파싱', () => {
    it('format:pdf를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:pdf' });
      expect(result.format).toBe('pdf');
    });

    it('format:jpg를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:jpg' });
      expect(result.format).toBe('jpg');
    });

    it('format:png를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:png' });
      expect(result.format).toBe('png');
    });

    it('format:webp를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:webp' });
      expect(result.format).toBe('webp');
    });

    it('format:auto를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:auto' });
      expect(result.format).toBe('auto');
    });

    it('잘못된 format은 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:invalid' });
      expect(result.format).toBeUndefined();
    });
  });

  describe('Page 파라미터 파싱', () => {
    it('page:1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'page:1' });
      expect(result.page).toBe(1);
    });

    it('page:5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'page:5' });
      expect(result.page).toBe(5);
    });

    it('page:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'page:0' });
      expect(result.page).toBeUndefined();
    });

    it('음수 page는 무시해야 함', () => {
      const result = parser.parse({ transform: 'page:-1' });
      expect(result.page).toBeUndefined();
    });

    it('잘못된 page(NaN)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'page:abc' });
      expect(result.page).toBeUndefined();
    });
  });

  describe('PageRange 파라미터 파싱', () => {
    it('pageRange:1-5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'pageRange:1-5' });
      expect(result.pageRange).toBe('1-5');
    });

    it('pageRange:10-20을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'pageRange:10-20' });
      expect(result.pageRange).toBe('10-20');
    });

    it('pageRange:1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'pageRange:1' });
      expect(result.pageRange).toBe('1');
    });
  });

  describe('DPI 파라미터 파싱', () => {
    it('dpi:300을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpi:300' });
      expect(result.dpi).toBe(300);
    });

    it('dpi:150을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpi:150' });
      expect(result.dpi).toBe(150);
    });

    it('dpi:72를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpi:72' });
      expect(result.dpi).toBe(72);
    });

    it('dpi:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'dpi:0' });
      expect(result.dpi).toBeUndefined();
    });

    it('음수 dpi는 무시해야 함', () => {
      const result = parser.parse({ transform: 'dpi:-100' });
      expect(result.dpi).toBeUndefined();
    });
  });

  describe('ToImage 파라미터 파싱', () => {
    it('toImage:png를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'toImage:png' });
      expect(result.toImage).toBe('png');
    });

    it('toImage:jpg를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'toImage:jpg' });
      expect(result.toImage).toBe('jpg');
    });

    it('toImage:jpeg를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'toImage:jpeg' });
      expect(result.toImage).toBe('jpeg');
    });

    it('toImage:webp를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'toImage:webp' });
      expect(result.toImage).toBe('webp');
    });

    it('잘못된 toImage 포맷은 무시해야 함', () => {
      const result = parser.parse({ transform: 'toImage:invalid' });
      expect(result.toImage).toBeUndefined();
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:pdf,page:1,dpi:300',
      });
      expect(result).toEqual({
        format: 'pdf',
        page: 1,
        dpi: 300,
      });
    });

    it('복잡한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'format:png,page:3,pageRange:1-10,dpi:150,toImage:jpg,thumbnail',
      });
      expect(result).toEqual({
        format: 'png',
        page: 3,
        pageRange: '1-10',
        dpi: 150,
        toImage: 'jpg',
        thumbnail: true,
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'format:pdf, page:1, dpi:300',
      });
      expect(result).toEqual({
        format: 'pdf',
        page: 1,
        dpi: 300,
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:pdf,invalid:value,page:1,format:invalid,dpi:300',
      });
      expect(result).toEqual({
        format: 'pdf',
        page: 1,
        dpi: 300,
      });
    });
  });

  describe('ExtractText 파라미터 파싱', () => {
    it('extractText를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'extractText' });
      expect(result.extractText).toBe(true);
    });
  });

  describe('ExtractMeta 파라미터 파싱', () => {
    it('extractMeta를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'extractMeta' });
      expect(result.extractMeta).toBe(true);
    });
  });

  describe('Rotate 파라미터 파싱', () => {
    it('rotate:90을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'rotate:90' });
      expect(result.rotate).toBe(90);
    });

    it('rotate:180을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'rotate:180' });
      expect(result.rotate).toBe(180);
    });

    it('rotate:270을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'rotate:270' });
      expect(result.rotate).toBe(270);
    });

    it('잘못된 rotate 값은 무시해야 함', () => {
      const result = parser.parse({ transform: 'rotate:45' });
      expect(result.rotate).toBeUndefined();
    });

    it('음수 rotate는 무시해야 함', () => {
      const result = parser.parse({ transform: 'rotate:-90' });
      expect(result.rotate).toBeUndefined();
    });
  });

  describe('Scale 파라미터 파싱', () => {
    it('scale:1.0을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'scale:1.0' });
      expect(result.scale).toBe(1.0);
    });

    it('scale:0.5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'scale:0.5' });
      expect(result.scale).toBe(0.5);
    });

    it('scale:2.0을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'scale:2.0' });
      expect(result.scale).toBe(2.0);
    });

    it('범위를 벗어난 scale은 무시해야 함', () => {
      const result = parser.parse({ transform: 'scale:0.1' });
      expect(result.scale).toBeUndefined();
    });

    it('너무 큰 scale은 무시해야 함', () => {
      const result = parser.parse({ transform: 'scale:5.0' });
      expect(result.scale).toBeUndefined();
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

    it('범위를 벗어난 quality는 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:0' });
      expect(result.quality).toBeUndefined();
    });

    it('너무 큰 quality는 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:101' });
      expect(result.quality).toBeUndefined();
    });
  });

  describe('확장된 복합 쿼리 파싱', () => {
    it('새로운 파라미터들을 포함한 복합 쿼리를 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'format:png,page:1,extractText,rotate:90,scale:1.5,quality:85',
      });
      expect(result).toEqual({
        format: 'png',
        page: 1,
        extractText: true,
        rotate: 90,
        scale: 1.5,
        quality: 85,
      });
    });

    it('메타데이터 추출과 텍스트 추출을 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'extractText,extractMeta',
      });
      expect(result).toEqual({
        extractText: true,
        extractMeta: true,
      });
    });
  });

  describe('엣지 케이스', () => {
    it('알 수 없는 키는 무시해야 함', () => {
      const result = parser.parse({ transform: 'unknown:value' });
      expect(result).toEqual({});
    });

    it('빈 값은 무시해야 함', () => {
      const result = parser.parse({ transform: 'page:' });
      expect(result.page).toBeUndefined();
    });

    it('콜론만 있는 경우 무시해야 함', () => {
      const result = parser.parse({ transform: ':' });
      expect(result).toEqual({});
    });

    it('연속된 콤마는 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:pdf,,page:1' });
      expect(result).toEqual({
        format: 'pdf',
        page: 1,
      });
    });
  });
});

import { describe, it, expect } from 'vitest';
import { FontTransformParser } from '../font-transform-parser';

describe('FontTransformParser', () => {
  const parser = new FontTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ url: 'https://example.com/font.ttf' });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Format 파라미터 파싱', () => {
    it('format:woff를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:woff' });
      expect(result.format).toBe('woff');
    });

    it('format:woff2를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:woff2' });
      expect(result.format).toBe('woff2');
    });

    it('format:ttf를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:ttf' });
      expect(result.format).toBe('ttf');
    });

    it('format:otf를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:otf' });
      expect(result.format).toBe('otf');
    });

    it('format:eot를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:eot' });
      expect(result.format).toBe('eot');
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

  describe('Subset 파라미터 파싱', () => {
    it('subset:latin을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'subset:latin' });
      expect(result.subset).toBe('latin');
    });

    it('subset:ABC를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'subset:ABC' });
      expect(result.subset).toBe('ABC');
    });

    it('subset:한글을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'subset:한글' });
      expect(result.subset).toBe('한글');
    });
  });

  describe('UnicodeRange 파라미터 파싱', () => {
    it('unicodeRange:U+0041-005A를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'unicodeRange:U+0041-005A' });
      expect(result.unicodeRange).toBe('U+0041-005A');
    });

    it('unicodeRange:U+AC00-D7AF를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'unicodeRange:U+AC00-D7AF' });
      expect(result.unicodeRange).toBe('U+AC00-D7AF');
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:woff2,subset:latin',
      });
      expect(result).toEqual({
        format: 'woff2',
        subset: 'latin',
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:woff2,invalid:value,subset:latin',
      });
      expect(result).toEqual({
        format: 'woff2',
        subset: 'latin',
      });
    });
  });

  describe('엣지 케이스', () => {
    it('알 수 없는 키는 무시해야 함', () => {
      const result = parser.parse({ transform: 'unknown:value' });
      expect(result).toEqual({});
    });

    it('빈 값은 빈 문자열로 파싱됨', () => {
      const result = parser.parse({ transform: 'subset:' });
      expect(result.subset).toBe('');
    });

    it('연속된 콤마는 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:woff2,,subset:latin' });
      expect(result).toEqual({
        format: 'woff2',
        subset: 'latin',
      });
    });
  });
});

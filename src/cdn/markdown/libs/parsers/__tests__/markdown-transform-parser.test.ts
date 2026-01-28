import { describe, it, expect } from 'vitest';
import { MarkdownTransformParser } from '../markdown-transform-parser';

describe('MarkdownTransformParser', () => {
  const parser = new MarkdownTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ url: 'https://example.com/doc.md' });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Boolean 파라미터 파싱', () => {
    it('sanitize를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'sanitize' });
      expect(result.sanitize).toBe(true);
    });

    it('extractMeta를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'extractMeta' });
      expect(result.extractMeta).toBe(true);
    });
  });

  describe('Format 파라미터 파싱', () => {
    it('format:html을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:html' });
      expect(result.format).toBe('html');
    });

    it('format:json을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:json' });
      expect(result.format).toBe('json');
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

  describe('Theme 파라미터 파싱', () => {
    it('theme:github을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'theme:github' });
      expect(result.theme).toBe('github');
    });

    it('theme:default를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'theme:default' });
      expect(result.theme).toBe('default');
    });

    it('theme:dark를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'theme:dark' });
      expect(result.theme).toBe('dark');
    });

    it('잘못된 theme은 무시해야 함', () => {
      const result = parser.parse({ transform: 'theme:invalid' });
      expect(result.theme).toBeUndefined();
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:html,sanitize,theme:github',
      });
      expect(result).toEqual({
        format: 'html',
        sanitize: true,
        theme: 'github',
      });
    });

    it('복잡한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:json,extractMeta,sanitize,theme:dark',
      });
      expect(result).toEqual({
        format: 'json',
        extractMeta: true,
        sanitize: true,
        theme: 'dark',
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'format:html, sanitize, theme:github',
      });
      expect(result).toEqual({
        format: 'html',
        sanitize: true,
        theme: 'github',
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'format:html,invalid:value,sanitize,format:invalid,theme:github',
      });
      expect(result).toEqual({
        format: 'html',
        sanitize: true,
        theme: 'github',
      });
    });
  });

  describe('엣지 케이스', () => {
    it('알 수 없는 키는 무시해야 함', () => {
      const result = parser.parse({ transform: 'unknown:value' });
      expect(result).toEqual({});
    });

    it('빈 값은 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:' });
      expect(result.format).toBeUndefined();
    });

    it('콜론만 있는 경우 무시해야 함', () => {
      const result = parser.parse({ transform: ':' });
      expect(result).toEqual({});
    });

    it('연속된 콤마는 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:html,,sanitize' });
      expect(result).toEqual({
        format: 'html',
        sanitize: true,
      });
    });
  });
});

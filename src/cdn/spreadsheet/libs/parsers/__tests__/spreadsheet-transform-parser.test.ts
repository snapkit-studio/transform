import { describe, it, expect } from 'vitest';
import { SpreadsheetTransformParser } from '../spreadsheet-transform-parser';

describe('SpreadsheetTransformParser', () => {
  const parser = new SpreadsheetTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({
        url: 'https://example.com/spreadsheet.xlsx',
      });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Boolean 파라미터 파싱', () => {
    it('headersOnly를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'headersOnly' });
      expect(result.headersOnly).toBe(true);
    });

    it('autoType을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'autoType' });
      expect(result.autoType).toBe(true);
    });

    it('skipEmptyRows를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'skipEmptyRows' });
      expect(result.skipEmptyRows).toBe(true);
    });

    it('여러 Boolean 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'headersOnly,autoType,skipEmptyRows',
      });
      expect(result.headersOnly).toBe(true);
      expect(result.autoType).toBe(true);
      expect(result.skipEmptyRows).toBe(true);
    });
  });

  describe('Format 파라미터 파싱', () => {
    it('format:json을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:json' });
      expect(result.format).toBe('json');
    });

    it('format:csv를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:csv' });
      expect(result.format).toBe('csv');
    });

    it('format:xlsx를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:xlsx' });
      expect(result.format).toBe('xlsx');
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

  describe('Sheet 파라미터 파싱', () => {
    it('sheet:0을 숫자로 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'sheet:0' });
      expect(result.sheet).toBe(0);
    });

    it('sheet:1을 숫자로 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'sheet:1' });
      expect(result.sheet).toBe(1);
    });

    it('sheet:Sheet1을 문자열로 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'sheet:Sheet1' });
      expect(result.sheet).toBe('Sheet1');
    });

    it('sheet:MySheet를 문자열로 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'sheet:MySheet' });
      expect(result.sheet).toBe('MySheet');
    });

    it('음수 sheet는 무시해야 함', () => {
      const result = parser.parse({ transform: 'sheet:-1' });
      expect(result.sheet).toBeUndefined();
    });
  });

  describe('Range 파라미터 파싱', () => {
    it('range:A1:D10을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'range:A1:D10' });
      expect(result.range).toBe('A1:D10');
    });

    it('range:B2:E20을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'range:B2:E20' });
      expect(result.range).toBe('B2:E20');
    });

    it('range:A1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'range:A1' });
      expect(result.range).toBe('A1');
    });
  });

  describe('HeaderRow 파라미터 파싱', () => {
    it('headerRow:1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'headerRow:1' });
      expect(result.headerRow).toBe(1);
    });

    it('headerRow:2를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'headerRow:2' });
      expect(result.headerRow).toBe(2);
    });

    it('headerRow:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'headerRow:0' });
      expect(result.headerRow).toBeUndefined();
    });

    it('음수 headerRow는 무시해야 함', () => {
      const result = parser.parse({ transform: 'headerRow:-1' });
      expect(result.headerRow).toBeUndefined();
    });

    it('잘못된 headerRow는 무시해야 함', () => {
      const result = parser.parse({ transform: 'headerRow:abc' });
      expect(result.headerRow).toBeUndefined();
    });
  });

  describe('Columns 파라미터 파싱', () => {
    it('columns:A|C|E를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'columns:A|C|E' });
      expect(result.columns).toBe('A|C|E');
    });

    it('columns:name|email을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'columns:name|email' });
      expect(result.columns).toBe('name|email');
    });

    it('columns:A를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'columns:A' });
      expect(result.columns).toBe('A');
    });
  });

  describe('Pagination 파라미터 파싱', () => {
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

    it('limit:100을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'limit:100' });
      expect(result.limit).toBe(100);
    });

    it('limit:50을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'limit:50' });
      expect(result.limit).toBe(50);
    });

    it('limit:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'limit:0' });
      expect(result.limit).toBeUndefined();
    });

    it('음수 limit은 무시해야 함', () => {
      const result = parser.parse({ transform: 'limit:-10' });
      expect(result.limit).toBeUndefined();
    });

    it('page와 limit을 동시에 파싱해야 함', () => {
      const result = parser.parse({ transform: 'page:2,limit:50' });
      expect(result.page).toBe(2);
      expect(result.limit).toBe(50);
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:json,sheet:0,page:1,limit:100',
      });
      expect(result).toEqual({
        format: 'json',
        sheet: 0,
        page: 1,
        limit: 100,
      });
    });

    it('복잡한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'format:json,sheet:Sheet1,range:A1:D10,headerRow:2,columns:A|C,page:1,limit:50,headersOnly,autoType,skipEmptyRows',
      });
      expect(result).toEqual({
        format: 'json',
        sheet: 'Sheet1',
        range: 'A1:D10',
        headerRow: 2,
        columns: 'A|C',
        page: 1,
        limit: 50,
        headersOnly: true,
        autoType: true,
        skipEmptyRows: true,
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'format:json, sheet:0, page:1',
      });
      expect(result).toEqual({
        format: 'json',
        sheet: 0,
        page: 1,
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'format:json,invalid:value,sheet:0,format:invalid,page:1,limit:100',
      });
      expect(result).toEqual({
        format: 'json',
        sheet: 0,
        page: 1,
        limit: 100,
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
      const result = parser.parse({ transform: 'format:json,,page:1' });
      expect(result).toEqual({
        format: 'json',
        page: 1,
      });
    });
  });
});

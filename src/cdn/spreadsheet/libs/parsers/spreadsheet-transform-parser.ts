import {
  SpreadsheetTransformParams,
  SpreadsheetTransformQuery,
} from '../../types/spreadsheet-transform.types';
import { BaseTransformParser } from '@/common/transform';
import type { ITransformParser } from '@/common/interfaces/transform-parser.interface';

export class SpreadsheetTransformParser
  extends BaseTransformParser<
    SpreadsheetTransformQuery,
    SpreadsheetTransformParams
  >
  implements
    ITransformParser<SpreadsheetTransformQuery, SpreadsheetTransformParams>
{
  protected parseBooleanOption(
    key: string,
    params: SpreadsheetTransformParams,
  ): void {
    switch (key) {
      case 'headersOnly':
        params.headersOnly = true;
        break;
      case 'autoType':
        params.autoType = true;
        break;
      case 'skipEmptyRows':
        params.skipEmptyRows = true;
        break;
    }
  }

  protected parseKeyValueOption(
    key: string,
    value: string,
    params: SpreadsheetTransformParams,
  ): void {
    switch (key) {
      case 'format':
        this.parseFormat(value, params);
        break;
      case 'sheet':
        this.parseSheet(value, params);
        break;
      case 'range':
        params.range = value;
        break;
      case 'headerRow': {
        const headerRow = this.parseInt(value);
        if (headerRow !== undefined && headerRow > 0) {
          params.headerRow = headerRow;
        }
        break;
      }
      case 'columns':
        params.columns = value;
        break;
      case 'page': {
        const page = this.parseInt(value);
        if (page !== undefined && page > 0) {
          params.page = page;
        }
        break;
      }
      case 'limit': {
        const limit = this.parseInt(value);
        if (limit !== undefined && limit > 0) {
          params.limit = limit;
        }
        break;
      }
    }
  }

  private parseFormat(value: string, params: SpreadsheetTransformParams): void {
    const allowedFormats = ['json', 'csv', 'xlsx', 'auto'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as 'json' | 'csv' | 'xlsx' | 'auto';
    }
  }

  private parseSheet(value: string, params: SpreadsheetTransformParams): void {
    // 숫자로 파싱 시도
    const sheetIndex = this.parseInt(value);

    // 유효한 숫자(0 이상)이면 숫자로 저장
    if (sheetIndex !== undefined && sheetIndex >= 0) {
      params.sheet = sheetIndex;
      return;
    }

    // 음수는 무시
    if (sheetIndex !== undefined && sheetIndex < 0) {
      return;
    }

    // 숫자가 아니면 문자열로 저장
    if (value) {
      params.sheet = value;
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'spreadsheet';
  }
}

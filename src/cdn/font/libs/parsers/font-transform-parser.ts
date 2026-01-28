import {
  FontTransformParams,
  FontTransformQuery,
} from '../../types/font-transform.types';
import { BaseTransformParser } from '@/common/transform';
import type { ITransformParser } from '@/common/interfaces/transform-parser.interface';

export class FontTransformParser
  extends BaseTransformParser<FontTransformQuery, FontTransformParams>
  implements ITransformParser<FontTransformQuery, FontTransformParams>
{
  protected parseBooleanOption(): void {
    // Font 모듈에는 boolean 파라미터가 없음
    return;
  }

  protected parseKeyValueOption(
    key: string,
    value: string,
    params: FontTransformParams,
  ): void {
    switch (key) {
      case 'format':
        this.parseFormat(value, params);
        break;
      case 'subset':
        params.subset = value;
        break;
      case 'unicodeRange':
        params.unicodeRange = value;
        break;
    }
  }

  private parseFormat(value: string, params: FontTransformParams): void {
    const allowedFormats = ['woff', 'woff2', 'ttf', 'otf', 'eot', 'auto'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as
        | 'woff'
        | 'woff2'
        | 'ttf'
        | 'otf'
        | 'eot'
        | 'auto';
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'font';
  }
}

import {
  MarkdownTransformParams,
  MarkdownTransformQuery,
} from '../../types/markdown-transform.types';
import { BaseTransformParser } from '@/common/transform';
import type { ITransformParser } from '@/common/interfaces/transform-parser.interface';

export class MarkdownTransformParser
  extends BaseTransformParser<MarkdownTransformQuery, MarkdownTransformParams>
  implements ITransformParser<MarkdownTransformQuery, MarkdownTransformParams>
{
  protected parseBooleanOption(
    key: string,
    params: MarkdownTransformParams,
  ): void {
    switch (key) {
      case 'sanitize':
        params.sanitize = true;
        break;
      case 'extractMeta':
        params.extractMeta = true;
        break;
    }
  }

  protected parseKeyValueOption(
    key: string,
    value: string,
    params: MarkdownTransformParams,
  ): void {
    switch (key) {
      case 'format':
        this.parseFormat(value, params);
        break;
      case 'theme':
        this.parseTheme(value, params);
        break;
    }
  }

  private parseFormat(value: string, params: MarkdownTransformParams): void {
    const allowedFormats = ['html', 'json', 'auto'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as 'html' | 'json' | 'auto';
    }
  }

  private parseTheme(value: string, params: MarkdownTransformParams): void {
    const allowedThemes = ['github', 'default', 'dark'];
    if (this.isAllowedValue(value, allowedThemes)) {
      params.theme = value as 'github' | 'default' | 'dark';
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'markdown';
  }
}

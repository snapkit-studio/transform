import {
  IconTransformParams,
  IconTransformQuery,
  isValidColor,
  isValidViewBox,
} from '../../types/icon-transform.types';
import { BaseTransformParser } from '@/common/transform';
import type { ITransformParser } from '@/common/interfaces/transform-parser.interface';

export class IconTransformParser
  extends BaseTransformParser<IconTransformQuery, IconTransformParams>
  implements ITransformParser<IconTransformQuery, IconTransformParams>
{
  protected parseBooleanOption(key: string, params: IconTransformParams): void {
    switch (key) {
      case 'optimize':
        params.optimize = true;
        break;
      case 'minify':
        params.minify = true;
        break;
      case 'removeMetadata':
        params.removeMetadata = true;
        break;
    }
  }

  protected parseKeyValueOption(
    key: string,
    value: string,
    params: IconTransformParams,
  ): void {
    switch (key) {
      // 크기 관련
      case 'size': {
        const size = this.parseInt(value);
        if (size !== undefined && size > 0 && size <= 2048) {
          params.size = size;
        }
        break;
      }
      case 'w':
      case 'width': {
        const width = this.parseInt(value);
        if (width !== undefined && width > 0 && width <= 2048) {
          params.width = width;
        }
        break;
      }
      case 'h':
      case 'height': {
        const height = this.parseInt(value);
        if (height !== undefined && height > 0 && height <= 2048) {
          params.height = height;
        }
        break;
      }
      case 'dpr': {
        const dpr = this.parseFloat(value);
        if (dpr !== undefined && this.isInRange(dpr, 1.0, 4.0)) {
          params.dpr = dpr;
        }
        break;
      }

      // 색상 관련
      case 'color':
        if (isValidColor(value)) {
          params.color = value;
        }
        break;
      case 'fill':
        if (isValidColor(value) || value === 'none') {
          params.fill = value;
        }
        break;
      case 'stroke':
        if (isValidColor(value)) {
          params.stroke = value;
        }
        break;
      case 'strokeWidth': {
        const strokeWidth = this.parseFloat(value);
        if (strokeWidth !== undefined && strokeWidth > 0 && strokeWidth <= 10) {
          params.strokeWidth = strokeWidth;
        }
        break;
      }

      // ViewBox 관련
      case 'viewBox':
        if (isValidViewBox(value)) {
          params.viewBox = value;
        }
        break;

      // 출력 설정
      case 'format':
        this.parseFormat(value, params);
        break;
      case 'quality': {
        const quality = this.parseInt(value);
        if (quality !== undefined && this.isInRange(quality, 1, 100)) {
          params.quality = quality;
        }
        break;
      }
    }
  }

  private parseFormat(value: string, params: IconTransformParams): void {
    const allowedFormats = ['svg', 'png', 'webp', 'avif', 'datauri'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as 'svg' | 'png' | 'webp' | 'avif' | 'datauri';
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'icon';
  }
}

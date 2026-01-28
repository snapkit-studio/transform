import {
  DocumentTransformParams,
  DocumentTransformQuery,
} from '../../types/document-transform.types';
import { BaseTransformParser } from '@/common/transform';

export class DocumentTransformParser extends BaseTransformParser<
  DocumentTransformQuery,
  DocumentTransformParams
> {
  protected parseBooleanOption(
    key: string,
    params: DocumentTransformParams,
  ): void {
    switch (key) {
      case 'thumbnail':
        params.thumbnail = true;
        break;
      case 'extractText':
        params.extractText = true;
        break;
      case 'extractMeta':
        params.extractMeta = true;
        break;
    }
  }

  protected parseKeyValueOption(
    key: string,
    value: string,
    params: DocumentTransformParams,
  ): void {
    switch (key) {
      case 'format':
        this.parseFormat(value, params);
        break;
      case 'page': {
        const page = this.parseInt(value);
        if (page !== undefined && page > 0) params.page = page;
        break;
      }
      case 'pageRange':
        params.pageRange = value;
        break;
      case 'dpi': {
        const dpi = this.parseInt(value);
        if (dpi !== undefined && dpi > 0) params.dpi = dpi;
        break;
      }
      case 'toImage':
        this.parseToImage(value, params);
        break;
      case 'rotate':
        this.parseRotate(value, params);
        break;
      case 'scale':
        this.parseScale(value, params);
        break;
      case 'quality':
        this.parseQuality(value, params);
        break;
    }
  }

  private parseFormat(value: string, params: DocumentTransformParams): void {
    const allowedFormats = ['pdf', 'jpg', 'png', 'webp', 'auto'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as 'pdf' | 'jpg' | 'png' | 'webp' | 'auto';
    }
  }

  private parseToImage(value: string, params: DocumentTransformParams): void {
    const allowedFormats = ['png', 'jpg', 'jpeg', 'webp'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.toImage = value;
    }
  }

  private parseRotate(value: string, params: DocumentTransformParams): void {
    const rotate = this.parseInt(value);
    const allowedRotations = [90, 180, 270];

    if (rotate !== undefined && allowedRotations.includes(rotate)) {
      params.rotate = rotate as 90 | 180 | 270;
    }
  }

  private parseScale(value: string, params: DocumentTransformParams): void {
    const scale = this.parseFloat(value);

    if (scale !== undefined && scale >= 0.5 && scale <= 2.0) {
      params.scale = scale;
    }
  }

  private parseQuality(value: string, params: DocumentTransformParams): void {
    const quality = this.parseInt(value);

    if (quality !== undefined && quality >= 1 && quality <= 100) {
      params.quality = quality;
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'document';
  }
}

import {
  ModelTransformParams,
  ModelTransformQuery,
} from '../../types/model-transform.types';
import { BaseTransformParser } from '@/common/transform';

export class ModelTransformParser extends BaseTransformParser<
  ModelTransformQuery,
  ModelTransformParams
> {
  protected parseBooleanOption(
    key: string,
    params: ModelTransformParams,
  ): void {
    switch (key) {
      case 'optimize':
        params.optimize = true;
        break;
      case 'compress':
        params.compress = true;
        break;
      case 'center':
        params.center = true;
        break;
      case 'animations':
        params.animations = true;
        break;
      case 'materialsOnly':
        params.materialsOnly = true;
        break;
      case 'thumbnail':
        params.thumbnail = true;
        break;
    }
  }

  protected parseKeyValueOption(
    key: string,
    value: string,
    params: ModelTransformParams,
  ): void {
    switch (key) {
      case 'format':
        this.parseFormat(value, params);
        break;
      case 'quality':
        this.parseQuality(value, params);
        break;
      case 'decimation':
        this.parseDecimation(value, params);
        break;
      case 'textureSize':
        this.parseTextureSize(value, params);
        break;
      case 'textureFormat':
        this.parseTextureFormat(value, params);
        break;
      case 'textureQuality':
        this.parseTextureQuality(value, params);
        break;
      case 'cameraAngle':
        this.parseCameraAngle(value, params);
        break;
      case 'backgroundColor':
        this.parseBackgroundColor(value, params);
        break;
      case 'scale':
        this.parseScale(value, params);
        break;
    }
  }

  /**
   * 출력 포맷 파싱
   */
  private parseFormat(value: string, params: ModelTransformParams): void {
    const allowedFormats = ['gltf', 'glb', 'obj', 'usdz', 'auto'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as 'gltf' | 'glb' | 'obj' | 'usdz' | 'auto';
    }
  }

  /**
   * 품질 파싱 (1-100)
   */
  private parseQuality(value: string, params: ModelTransformParams): void {
    const quality = this.parseInt(value);
    if (quality !== undefined && this.isInRange(quality, 1, 100)) {
      params.quality = quality;
    }
  }

  /**
   * 폴리곤 감소율 파싱 (0.0-1.0)
   */
  private parseDecimation(value: string, params: ModelTransformParams): void {
    const decimation = this.parseFloat(value);
    if (decimation !== undefined && decimation > 0 && decimation <= 1.0) {
      params.decimation = decimation;
    }
  }

  /**
   * 텍스처 크기 파싱 (양수)
   */
  private parseTextureSize(value: string, params: ModelTransformParams): void {
    const size = this.parseInt(value);
    if (size !== undefined && size > 0) {
      params.textureSize = size;
    }
  }

  /**
   * 텍스처 포맷 파싱
   */
  private parseTextureFormat(
    value: string,
    params: ModelTransformParams,
  ): void {
    const allowedFormats = ['png', 'jpg', 'webp', 'basis', 'ktx2'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.textureFormat = value as 'png' | 'jpg' | 'webp' | 'basis' | 'ktx2';
    }
  }

  /**
   * 텍스처 품질 파싱 (1-100)
   */
  private parseTextureQuality(
    value: string,
    params: ModelTransformParams,
  ): void {
    const quality = this.parseInt(value);
    if (quality !== undefined && this.isInRange(quality, 1, 100)) {
      params.textureQuality = quality;
    }
  }

  /**
   * 카메라 앵글 파싱
   */
  private parseCameraAngle(value: string, params: ModelTransformParams): void {
    const allowedAngles = [
      'front',
      'back',
      'left',
      'right',
      'top',
      'bottom',
      'iso',
    ];
    if (this.isAllowedValue(value, allowedAngles)) {
      params.cameraAngle = value as
        | 'front'
        | 'back'
        | 'left'
        | 'right'
        | 'top'
        | 'bottom'
        | 'iso';
    }
  }

  /**
   * 배경색 파싱 (hex color 또는 transparent)
   */
  private parseBackgroundColor(
    value: string,
    params: ModelTransformParams,
  ): void {
    // 간단한 hex color 검증 (#fff, #ffffff) 또는 transparent
    if (
      value === 'transparent' ||
      /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)
    ) {
      params.backgroundColor = value;
    }
  }

  /**
   * 스케일 파싱 (양수)
   */
  private parseScale(value: string, params: ModelTransformParams): void {
    const scale = this.parseFloat(value);
    if (scale !== undefined && scale > 0) {
      params.scale = scale;
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'model';
  }
}

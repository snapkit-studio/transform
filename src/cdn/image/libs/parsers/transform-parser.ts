import { BaseTransformParser } from '@/common/transform';
import { PresetName, SNS_PRESETS } from '@/config/cdn.config';
import {
  ImageTransformParams,
  ImageTransformQuery,
} from '@/libs/types/image-transform.types';
import { Injectable } from '@nestjs/common';

/**
 * 이미지 변환 쿼리 파라미터 파서 서비스
 *
 * BaseTransformParser를 상속하여 이미지 전용 파라미터 파싱 로직 구현
 * 콤마 분리, 콜론 파싱 등 핵심 로직은 부모 클래스에서 처리
 *
 * 예: "w:800,h:600,format:webp,q:85" → { width: 800, height: 600, format: 'webp', quality: 85 }
 *
 * @Injectable 데코레이터를 통해 NestJS 의존성 주입 시스템에서 사용 가능
 */
@Injectable()
export class TransformParser extends BaseTransformParser<
  ImageTransformQuery,
  ImageTransformParams
> {
  /**
   * Boolean 옵션 파싱 (grayscale, flip, flop)
   * 콜론이 없는 단독 키워드 옵션 처리
   */
  protected parseBooleanOption(
    key: string,
    params: ImageTransformParams,
  ): void {
    if (key === 'grayscale') params.grayscale = true;
    else if (key === 'flip') params.flip = true;
    else if (key === 'flop') params.flop = true;
  }

  /**
   * 키:값 형식의 옵션 파싱
   * 이미지 전용 파라미터 매핑
   */
  protected parseKeyValueOption(
    key: string,
    value: string,
    params: ImageTransformParams,
  ): void {
    switch (key) {
      case 'preset':
        this.parsePreset(value, params);
        break;

      case 'w':
        this.parseWidth(value, params);
        break;

      case 'h':
        this.parseHeight(value, params);
        break;

      case 'fit':
        this.parseFit(value, params);
        break;

      case 'rotation':
        this.parseRotation(value, params);
        break;

      case 'blur':
        this.parseBlur(value, params);
        break;

      case 'format':
        this.parseFormat(value, params);
        break;

      case 'extract':
        this.parseExtract(value, params);
        break;

      case 'dpr':
        this.parseDpr(value, params);
        break;

      case 'quality':
        this.parseQuality(value, params);
        break;

      case 'loop':
        this.parseLoop(value, params);
        break;

      case 'delay':
        this.parseDelay(value, params);
        break;

      case 'colors':
        this.parseColors(value, params);
        break;

      case 'dither':
        this.parseDither(value, params);
        break;
    }
  }

  /**
   * 너비 파싱
   */
  private parseWidth(value: string, params: ImageTransformParams): void {
    const width = this.parseInt(value);
    if (width !== undefined) params.width = width;
  }

  /**
   * 높이 파싱
   */
  private parseHeight(value: string, params: ImageTransformParams): void {
    const height = this.parseInt(value);
    if (height !== undefined) params.height = height;
  }

  /**
   * Fit 모드 파싱
   */
  private parseFit(value: string, params: ImageTransformParams): void {
    const allowedFits = ['contain', 'cover', 'fill', 'inside', 'outside'];
    if (this.isAllowedValue(value, allowedFits)) {
      params.fit = value as 'contain' | 'cover' | 'fill' | 'inside' | 'outside';
    }
  }

  /**
   * 회전 각도 파싱
   */
  private parseRotation(value: string, params: ImageTransformParams): void {
    const rotation = this.parseInt(value);
    if (rotation !== undefined) params.rotation = rotation;
  }

  /**
   * 블러 강도 파싱
   */
  private parseBlur(value: string, params: ImageTransformParams): void {
    const blur = this.parseInt(value);
    if (blur !== undefined) params.blur = blur;
  }

  /**
   * 출력 포맷 파싱
   * mp4, webm은 GIF 소스를 비디오로 변환
   */
  private parseFormat(value: string, params: ImageTransformParams): void {
    const allowedFormats = [
      'jpeg',
      'jpg',
      'png',
      'webp',
      'avif',
      'gif',
      'tiff',
      'tif',
      'mp4',
      'webm',
      'auto',
    ];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as
        | 'jpeg'
        | 'jpg'
        | 'png'
        | 'webp'
        | 'avif'
        | 'gif'
        | 'tiff'
        | 'tif'
        | 'mp4'
        | 'webm'
        | 'auto';
    }
  }

  /**
   * 영역 추출 파싱
   * 형식: extract:x-y-width-height (예: extract:10-20-100-200)
   */
  private parseExtract(value: string, params: ImageTransformParams): void {
    const extractParts = value.split('-').map((v) => this.parseInt(v));
    if (
      extractParts.length === 4 &&
      extractParts.every((v) => v !== undefined)
    ) {
      params.extract = {
        x: extractParts[0],
        y: extractParts[1],
        width: extractParts[2],
        height: extractParts[3],
      };
    }
  }

  /**
   * DPR 파싱 (1.0 ~ 4.0)
   */
  private parseDpr(value: string, params: ImageTransformParams): void {
    const dpr = this.parseFloat(value);
    if (dpr !== undefined && this.isInRange(dpr, 1.0, 4.0)) {
      params.dpr = dpr;
    }
  }

  /**
   * 품질 파싱 (1 ~ 100)
   */
  private parseQuality(value: string, params: ImageTransformParams): void {
    const quality = this.parseInt(value);
    if (quality !== undefined && this.isInRange(quality, 1, 100)) {
      params.quality = quality;
    }
  }

  /**
   * 반복 횟수 파싱 (0 ~ 100)
   * GIF, WEBP에서 애니메이션 반복 횟수 설정
   * 0 = 무한 반복 (기본값)
   */
  private parseLoop(value: string, params: ImageTransformParams): void {
    const loop = this.parseInt(value);
    if (loop !== undefined && this.isInRange(loop, 0, 100)) {
      params.loop = loop;
    }
  }

  /**
   * 프레임 간 지연 시간 파싱 (10 ~ 10000 ms)
   * GIF, WEBP에서 애니메이션 속도 조절
   */
  private parseDelay(value: string, params: ImageTransformParams): void {
    const delay = this.parseInt(value);
    if (delay !== undefined && this.isInRange(delay, 10, 10000)) {
      params.delay = delay;
    }
  }

  /**
   * GIF 팔레트 색상 수 파싱 (2 ~ 256)
   * 색상 수를 줄이면 파일 크기 감소 (예: 128색 → 30-50% 감소)
   */
  private parseColors(value: string, params: ImageTransformParams): void {
    const colors = this.parseInt(value);
    if (colors !== undefined && this.isInRange(colors, 2, 256)) {
      params.colors = colors;
    }
  }

  /**
   * GIF 디더링 강도 파싱 (0.0 ~ 1.0)
   * 낮은 값 = 작은 파일, 높은 값 = 부드러운 색상 전환
   */
  private parseDither(value: string, params: ImageTransformParams): void {
    const dither = this.parseFloat(value);
    if (dither !== undefined && this.isInRange(dither, 0.0, 1.0)) {
      params.dither = dither;
    }
  }

  /**
   * SNS Preset 파싱
   * 형식: preset:facebook_og, preset:instagram_post 등
   * SNS 플랫폼별로 최적화된 이미지 크기와 비율을 자동으로 적용
   *
   * 주의: preset으로 설정된 값은 명시적으로 지정된 파라미터(w, h, fit)에 의해 덮어쓰일 수 있음
   * 예: preset:facebook_og,w:800 → width는 800 (preset의 1200이 아님)
   */
  private parsePreset(value: string, params: ImageTransformParams): void {
    // 빈 값이면 무시
    if (!value) {
      return;
    }

    // value가 유효한 preset 이름인지 확인
    const presetName = value as PresetName;
    const preset = SNS_PRESETS[presetName];

    if (preset) {
      // preset의 값들을 params에 적용
      // 단, 이후에 명시적으로 지정된 파라미터가 있으면 덮어쓰임
      params.width = preset.width;
      params.height = preset.height;
      params.fit = preset.fit;
    }
    // 유효하지 않은 preset 이름이면 무시 (silent failure)
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'image';
  }
}

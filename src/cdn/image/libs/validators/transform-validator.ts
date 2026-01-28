import { BadRequestException, Injectable } from '@nestjs/common';
import { ImageTransformParams } from '@/libs/types/image-transform.types';
import { RESOURCE_LIMITS } from '@/config/resource-limits.config';

/**
 * 이미지 변환 파라미터 검증 서비스
 *
 * 파싱된 변환 파라미터의 유효성을 검증
 * - 범위 체크 (width, height, quality, etc.)
 * - 포맷 검증
 * - DPR 검증
 *
 * @Injectable 데코레이터를 통해 NestJS 의존성 주입 시스템에서 사용 가능
 */
@Injectable()
export class TransformValidator {
  /**
   * 변환 파라미터 검증
   *
   * @param params - 파싱된 변환 파라미터
   * @throws BadRequestException - 유효하지 않은 파라미터가 있을 경우
   *
   * @example
   * ```typescript
   * const validator = new TransformValidator();
   * validator.validate({ width: 8000, height: 6000 }); // throws BadRequestException
   * ```
   */
  validate(params: ImageTransformParams): void {
    this.validateWidth(params.width);
    this.validateHeight(params.height);
    this.validateQuality(params.quality);
    this.validateFormat(params.format);
    this.validateDpr(params.dpr);
    this.validateBlur(params.blur);
    this.validateRotation(params.rotation);
    this.validateExtract(params.extract);
    this.validateFit(params.fit);
  }

  /**
   * 너비 검증
   */
  private validateWidth(width?: number): void {
    if (width === undefined) return;

    if (width <= 0 || width > RESOURCE_LIMITS.IMAGE.MAX_RESIZE_WIDTH) {
      throw new BadRequestException(
        `width는 1~${RESOURCE_LIMITS.IMAGE.MAX_RESIZE_WIDTH} 사이여야 합니다. (현재: ${width})`,
      );
    }
  }

  /**
   * 높이 검증
   */
  private validateHeight(height?: number): void {
    if (height === undefined) return;

    if (height <= 0 || height > RESOURCE_LIMITS.IMAGE.MAX_RESIZE_HEIGHT) {
      throw new BadRequestException(
        `height는 1~${RESOURCE_LIMITS.IMAGE.MAX_RESIZE_HEIGHT} 사이여야 합니다. (현재: ${height})`,
      );
    }
  }

  /**
   * 품질 검증
   */
  private validateQuality(quality?: number): void {
    if (quality === undefined) return;

    if (
      quality < RESOURCE_LIMITS.IMAGE.MIN_QUALITY ||
      quality > RESOURCE_LIMITS.IMAGE.MAX_QUALITY
    ) {
      throw new BadRequestException(
        `quality는 ${RESOURCE_LIMITS.IMAGE.MIN_QUALITY}~${RESOURCE_LIMITS.IMAGE.MAX_QUALITY} 사이여야 합니다. (현재: ${quality})`,
      );
    }
  }

  /**
   * 포맷 검증
   * mp4, webm은 GIF 소스를 비디오로 변환하는 용도
   */
  private validateFormat(
    format?:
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
      | 'auto',
  ): void {
    if (format === undefined) return;

    const validFormats = [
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
    if (!validFormats.includes(format)) {
      throw new BadRequestException(
        `format은 ${validFormats.join(', ')} 중 하나여야 합니다. (현재: ${format})`,
      );
    }
  }

  /**
   * DPR 검증
   */
  private validateDpr(dpr?: number): void {
    if (dpr === undefined) return;

    if (
      dpr < RESOURCE_LIMITS.IMAGE.MIN_DPR ||
      dpr > RESOURCE_LIMITS.IMAGE.MAX_DPR
    ) {
      throw new BadRequestException(
        `dpr은 ${RESOURCE_LIMITS.IMAGE.MIN_DPR}~${RESOURCE_LIMITS.IMAGE.MAX_DPR} 사이여야 합니다. (현재: ${dpr})`,
      );
    }
  }

  /**
   * 블러 강도 검증
   */
  private validateBlur(blur?: number): void {
    if (blur === undefined) return;

    if (blur < 0 || blur > RESOURCE_LIMITS.IMAGE.MAX_BLUR) {
      throw new BadRequestException(
        `blur는 0~${RESOURCE_LIMITS.IMAGE.MAX_BLUR} 사이여야 합니다. (현재: ${blur})`,
      );
    }
  }

  /**
   * 회전 각도 검증
   */
  private validateRotation(rotation?: number): void {
    if (rotation === undefined) return;

    // 회전 각도는 -360 ~ 360 범위
    if (rotation < -360 || rotation > 360) {
      throw new BadRequestException(
        `rotation은 -360~360 사이여야 합니다. (현재: ${rotation})`,
      );
    }
  }

  /**
   * 영역 추출 파라미터 검증
   */
  private validateExtract(extract?: {
    x: number;
    y: number;
    width: number;
    height: number;
  }): void {
    if (extract === undefined) return;

    // x, y는 음수일 수 없음
    if (extract.x < 0 || extract.y < 0) {
      throw new BadRequestException(
        `extract의 x, y는 0 이상이어야 합니다. (현재: x=${extract.x}, y=${extract.y})`,
      );
    }

    // width, height는 양수여야 함
    if (extract.width <= 0 || extract.height <= 0) {
      throw new BadRequestException(
        `extract의 width, height는 양수여야 합니다. (현재: width=${extract.width}, height=${extract.height})`,
      );
    }

    // 최대 크기 제한
    if (
      extract.width > RESOURCE_LIMITS.IMAGE.MAX_EXTRACT_WIDTH ||
      extract.height > RESOURCE_LIMITS.IMAGE.MAX_EXTRACT_HEIGHT
    ) {
      throw new BadRequestException(
        `extract의 크기는 ${RESOURCE_LIMITS.IMAGE.MAX_EXTRACT_WIDTH}x${RESOURCE_LIMITS.IMAGE.MAX_EXTRACT_HEIGHT}를 초과할 수 없습니다. (현재: ${extract.width}x${extract.height})`,
      );
    }
  }

  /**
   * Fit 모드 검증
   */
  private validateFit(
    fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside',
  ): void {
    if (fit === undefined) return;

    const validFits = ['contain', 'cover', 'fill', 'inside', 'outside'];
    if (!validFits.includes(fit)) {
      throw new BadRequestException(
        `fit은 ${validFits.join(', ')} 중 하나여야 합니다. (현재: ${fit})`,
      );
    }
  }
}

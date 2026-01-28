import { ResizeOptions } from 'sharp';

/**
 * query example: "?region=100,100,200,200,pct"
 *
 * 100,100,200,200: 이미지 좌표
 * pct: 이미지 리전 타입(pct: 비율)
 */
export interface RegionParam {
  x: number;
  y: number;
  width: number;
  height: number;
  percent?: boolean;
}

/**
 * query example: "?resize=100,100,pct"
 *
 * 100,100: 이미지 크기
 * pct: 이미지 크기 타입(pct: 비율)
 */
export interface ResizeParam
  extends Pick<ResizeOptions, 'width' | 'height' | 'fit'> {
  percent?: boolean;
  background?: [number, number, number, number];

  // 고급 크롭 파라미터
  aspectRatio?: string; // "16-9", "1-1", "4-3" 형식
  cropMode?: 'fill' | 'limit'; // c:fill 또는 c:limit
  gravity?:
    | 'north'
    | 'northeast'
    | 'east'
    | 'southeast'
    | 'south'
    | 'southwest'
    | 'west'
    | 'northwest'
    | 'center'
    | 'centre'; // 크롭 위치
}

/**
 * query example: "?rotation=90"
 * query example: "?flip=true"
 * query example: "?flop=true"
 *
 * 90: 이미지 회전 각도
 */
export interface RotationParam {
  rotate?: number;
  flip?: boolean;
  flop?: boolean;
}

/**
 * query example: "?grayscale=true"
 *
 * grayscale: 이미지 흑백 여부
 */
export interface GrayscaleParam {
  /**
   * 컬러 → 흑백
   */
  grayscale?: boolean;
}

/**
 * query example: "?threshold=128"
 *
 * 128: 흑백 임계값(default: 128)
 */
export interface ThresholdParam {
  /**
   * 흑백(또는 컬러) → 완전한 흑/백(두 가지 색만 존재, 경계 강조)
   * 0 ~ 255 (default: 128)
   */
  threshold?: number;
}

/**
 * query example: "?color=128,128,128"
 * query example: "?negate=true"
 * query example: "?normalize=true"
 *
 * 128,128,128: 색상
 */
export interface ColorParam {
  tint?: { r: number; g: number; b: number };
  /**
   * 색상 반전
   */
  negate?: boolean;
  /**
   * 색상 정규화
   */
  normalize?: boolean;
}

/**
 * query example: "?blur=10"
 *
 * 10: 블러 또는 샤프닝 강도
 */
export interface BlurParam {
  blur?: number | boolean;
  sharpen?: number;
}

/**
 * query example: "?brightness=10"
 * query example: "?hue=10"
 * query example: "?lightness=10"
 * query example: "?saturation=10"
 *
 * 10: 밝기, 대비, 채도
 */
export interface ModulateParam {
  brightness?: number;
  hue?: number;
  lightness?: number;
  saturation?: number;
}

/**
 * 이미지 합성
 */
// export interface CompositeParam {
//   composite?: OverlayOptions[];
// }

export interface TimeoutParam {
  /**
   * 최대 30초(lambda 함수 실행 시간 제한)
   */
  timeout?: number;
}

export interface TransformParams {
  region?: RegionParam;
  resize?: ResizeParam;
  rotation?: RotationParam;
  grayscale?: GrayscaleParam;
  threshold?: ThresholdParam;
  color?: ColorParam;
  blur?: BlurParam;
  modulate?: ModulateParam;
  // composite?: CompositeParam;
  quality?: number;
  // format?: keyof FormatEnum;
  timeout?: TimeoutParam;
}

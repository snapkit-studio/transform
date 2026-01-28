import {
  BaseTransformQuery,
  BaseTransformParams,
  BaseTransformResult,
} from '@/common/transform';

/**
 * HTTP 쿼리 파라미터 타입
 * Controller에서 받는 원본 쿼리 파라미터
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ImageTransformQuery extends BaseTransformQuery {}

/**
 * 이미지 변환 파라미터
 * Image 모듈에서 실제로 사용하는 파라미터만 정의
 *
 * 구현 상태: ✅ 모든 파라미터 완전히 구현됨
 *
 * @remarks
 * Sharp 라이브러리 기반으로 완전히 구현되어 있습니다.
 * 단, SVG, BMP, ICO 형식은 MIME 타입만 정의되어 있고 실제 변환은 지원하지 않습니다.
 */
export interface ImageTransformParams extends BaseTransformParams {
  // ===== 크기 조정 (BaseTransformParams에서 상속) =====
  // width?: number;
  // height?: number;
  // dpr?: number;
  // quality?: number;

  /** ✅ IMPLEMENTED - 리사이즈 맞춤 방식 */
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside';

  // ===== 시각 효과 =====
  /** ✅ IMPLEMENTED - 회전 각도 (-360 ~ 360) */
  rotation?: number;

  /** ✅ IMPLEMENTED - 블러 강도 (0 ~ 20) */
  blur?: number;

  /** ✅ IMPLEMENTED - 그레이스케일 변환 여부 */
  grayscale?: boolean;

  /** ✅ IMPLEMENTED - 상하 뒤집기 */
  flip?: boolean;

  /** ✅ IMPLEMENTED - 좌우 뒤집기 */
  flop?: boolean;

  // ===== 영역 추출 =====
  /** ✅ IMPLEMENTED - 영역 추출 좌표 및 크기 */
  extract?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };

  // ===== 출력 설정 =====
  /** ✅ IMPLEMENTED - 출력 포맷 (GIF 소스에 webp 적용 시 자동으로 애니메이션 유지, mp4/webm은 비디오 변환) */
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
    | 'auto';

  // ===== 애니메이션 공통 설정 (GIF + WebP) =====
  /** ✅ IMPLEMENTED - 반복 횟수 (0=무한, 1-100) */
  loop?: number;

  /** ✅ IMPLEMENTED - 프레임 간 지연 시간 (ms, 10-10000) */
  delay?: number;

  // ===== GIF 전용 설정 =====
  /** ✅ IMPLEMENTED - 팔레트 색상 수 (2-256, 기본값: 256) */
  colors?: number;

  /** ✅ IMPLEMENTED - 디더링 강도 (0.0-1.0, 기본값: 1.0) */
  dither?: number;
}

/**
 * 변환 결과 타입
 * Service에서 Controller로 반환되는 결과
 * BaseTransformResult를 확장 (현재는 추가 필드 없음)
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ImageTransformResult extends BaseTransformResult {
  // buffer, contentType, isOriginal은 BaseTransformResult에서 상속
  // 이미지 전용 추가 필드가 필요하면 여기에 정의
}

import { BaseTransformQuery, BaseTransformResult } from '@/common/transform';

/**
 * HTTP 쿼리 파라미터 타입
 * Controller에서 받는 원본 쿼리 파라미터
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface VideoTransformQuery extends BaseTransformQuery {}

/**
 * 비디오 변환 파라미터 (Shallow Features + GIF + 기본 변환)
 * Video 모듈에서 실제로 사용하는 필수 파라미터만 정의
 *
 * v2.0 변경사항:
 * - DEEP → SHALLOW: 복잡한 제어 파라미터 제거
 * - 3가지 핵심 기능만 제공: 썸네일, 프리뷰, 트랜스코딩
 *
 * v2.1 추가:
 * - GIF 변환 지원: format:gif, start, end, fps, gifQuality
 *
 * v2.2 추가 (Phase 1 - 기본 변환):
 * - 리사이징: width, height
 * - 크롭: crop
 * - 플립: flip
 * - 회전: rotate
 */
export interface VideoTransformParams {
  // ===== 출력 포맷 =====
  /** ✅ 간단한 트랜스코딩: 웹 호환 포맷 변환 (mp4, webm, gif 지원) */
  format?: 'mp4' | 'webm' | 'gif';

  // ===== 썸네일 생성 =====
  /** ✅ 썸네일/포스터 추출: 비디오의 특정 시점 이미지 추출
   * - true: 첫 프레임 (0초)
   * - number: 특정 시점 (초 단위)
   */
  thumbnail?: boolean | number;

  // ===== 애니메이션 프리뷰 =====
  /** ✅ 애니메이션 프리뷰: 짧은 움짤 생성 (hover 효과용)
   * - true: 기본 3초 프리뷰
   * - number: 커스텀 길이 (1-10초)
   */
  preview?: boolean | number;

  // ===== GIF 변환 =====
  /** ✅ GIF 시작 시점 (초 단위) */
  start?: number;

  /** ✅ GIF 종료 시점 (초 단위) */
  end?: number;

  /** ✅ GIF 프레임 레이트 (1-30 fps) */
  fps?: number;

  /** ✅ GIF 품질 설정 */
  gifQuality?: 'low' | 'medium' | 'high';

  // ===== 기본 변환 (Phase 1) =====
  /** ✅ 비디오 너비 (픽셀) - 높이와 함께 지정하거나 단독으로 사용 (비율 유지) */
  width?: number;

  /** ✅ 비디오 높이 (픽셀) - 너비와 함께 지정하거나 단독으로 사용 (비율 유지) */
  height?: number;

  /** ✅ 크롭 영역 지정
   * - w: 크롭 너비
   * - h: 크롭 높이
   * - x: 시작 x 좌표 (기본값: 0)
   * - y: 시작 y 좌표 (기본값: 0)
   */
  crop?: {
    w: number;
    h: number;
    x?: number;
    y?: number;
  };

  /** ✅ 플립 방향 (좌우 반전 또는 상하 반전) */
  flip?: 'horizontal' | 'vertical';

  /** ✅ 회전 각도 (90도, 180도, 270도) */
  rotate?: 90 | 180 | 270;
}

/**
 * 변환 결과 타입
 * Service에서 Controller로 반환되는 결과
 */
export interface VideoTransformResult extends BaseTransformResult {
  // buffer, contentType, isOriginal은 BaseTransformResult에서 상속

  /** 썸네일 버퍼 (썸네일 생성 요청 시) */
  thumbnailBuffer?: Buffer;

  /** 썸네일 Content-Type (썸네일 생성 요청 시) */
  thumbnailContentType?: string;
}

/**
 * 비디오 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasVideoTransform(params: VideoTransformParams): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

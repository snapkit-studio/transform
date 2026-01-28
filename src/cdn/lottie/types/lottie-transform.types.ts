import {
  BaseTransformParams,
  BaseTransformQuery,
  BaseTransformResult,
} from '@/common/transform';

/**
 * Lottie 애니메이션 변환 파라미터
 * Lottie JSON 내용을 수정하는 파라미터만 정의
 *
 * @remarks
 * Lottie JSON 원본을 transform 파라미터로 수정하여 반환합니다.
 */
export interface LottieTransformQuery
  extends BaseTransformQuery,
    BaseTransformParams {
  // ===== BaseTransformParams에서 상속된 필드 =====
  // width?: number;      - Lottie JSON의 w 필드 수정
  // height?: number;     - Lottie JSON의 h 필드 수정

  // ===== 애니메이션 제어 =====
  /** 재생 속도 (0.5 ~ 2.0, 기본값: 1.0) */
  speed?: number;

  /** 반복 재생 활성화 */
  loop?: boolean;

  /** 자동 재생 활성화 */
  autoplay?: boolean;

  // ===== 프레임 범위 =====
  /** 시작 프레임 번호 (0부터 시작) */
  start?: number;

  /** 종료 프레임 번호 */
  end?: number;

  // ===== 시각적 설정 =====
  /** 배경색 (16진수, 예: "FFFFFF", "FF0000") */
  background?: string;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface LottieTransformResult extends BaseTransformResult {}

/**
 * Lottie 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasLottieTransform(params: LottieTransformQuery): boolean {
  // BaseTransformParams에서 상속된 width, height도 체크
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

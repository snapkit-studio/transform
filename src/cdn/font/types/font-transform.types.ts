import { BaseTransformQuery, BaseTransformResult } from '@/common/transform';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface FontTransformQuery extends BaseTransformQuery {}

/**
 * 폰트 변환 파라미터
 * Font 모듈에서 실제로 사용하는 파라미터만 정의
 *
 * 구현 상태 범례:
 * - ✅ IMPLEMENTED: 완전히 구현됨
 * - ⚠️ PARTIAL: 제약사항 있음
 *
 * @remarks
 * ⚠️ 중요한 제약사항:
 * - subset-font 라이브러리 제약으로 서브셋팅 없는 순수 포맷 변환이 불가능합니다
 * - 포맷 변환 시 반드시 subset 또는 unicodeRange 파라미터를 함께 사용해야 합니다
 * - 서브셋팅 없이 포맷만 변환 요청 시 원본을 그대로 반환합니다
 */
export interface FontTransformParams {
  // ===== 서브셋팅 =====
  /** ✅ IMPLEMENTED - 문자 서브셋 (예: "latin", "korean", "japanese") */
  subset?: string;

  /** ✅ IMPLEMENTED - 유니코드 범위 (예: "U+0000-00FF", "U+AC00-D7A3") */
  unicodeRange?: string;

  /** ✅ IMPLEMENTED - WOFF2로 변환 (서브셋팅과 함께 사용 필요) */
  toWoff2?: boolean;

  // ===== 출력 설정 =====
  /** ✅ IMPLEMENTED - 출력 포맷 (서브셋팅과 함께 사용 필요, eot는 auto 처리됨) */
  format?: 'woff' | 'woff2' | 'ttf' | 'otf' | 'eot' | 'auto';
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface FontTransformResult extends BaseTransformResult {}

/**
 * 폰트 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasFontTransform(params: FontTransformParams): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

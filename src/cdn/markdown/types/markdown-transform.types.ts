import { BaseTransformQuery, BaseTransformResult } from '@/common/transform';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface MarkdownTransformQuery extends BaseTransformQuery {}

/**
 * 마크다운 변환 파라미터
 *
 * 구현 상태 범례:
 * - ✅ IMPLEMENTED: 완전히 구현됨
 * - 🚧 PLANNED: 구현 예정
 *
 * @remarks
 * 마크다운 파일을 HTML로 변환하거나 메타데이터를 추출합니다.
 */
export interface MarkdownTransformParams {
  // ===== 출력 포맷 =====
  /** ✅ IMPLEMENTED - 출력 포맷 (html: HTML 변환, json: 메타데이터만 추출, auto: 자동 감지) */
  format?: 'html' | 'json' | 'auto';

  // ===== 변환 옵션 =====
  /** ✅ IMPLEMENTED - HTML sanitize 적용 (XSS 방지) */
  sanitize?: boolean;

  /** ✅ IMPLEMENTED - Front-matter 메타데이터 추출 */
  extractMeta?: boolean;

  // ===== 스타일 옵션 =====
  /** ✅ IMPLEMENTED - CSS 테마 적용 (github: GitHub 스타일, default: 기본 스타일, dark: 다크 모드) */
  theme?: 'github' | 'default' | 'dark';
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface MarkdownTransformResult extends BaseTransformResult {}

/**
 * 마크다운 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasMarkdownTransform(params: MarkdownTransformParams): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

/**
 * 마크다운 출력 포맷별 MIME 타입 반환
 * @param format 출력 포맷
 * @returns MIME 타입
 */
export function getMarkdownMimeType(format: string): string {
  switch (format) {
    case 'html':
      return 'text/html';
    case 'json':
      return 'application/json';
    default:
      return 'text/html'; // 기본값
  }
}

import {
  BaseTransformQuery,
  BaseTransformResult,
  BaseTransformParams,
} from '@/common/transform';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface DocumentTransformQuery extends BaseTransformQuery {}

/**
 * 문서 변환 파라미터
 * Document 모듈에서 실제로 사용하는 파라미터만 정의
 *
 * 구현 상태 범례:
 * - ✅ IMPLEMENTED: 완전히 구현됨
 * - ⚠️ PARTIAL: PDF만 지원, 다른 문서 형식은 미지원
 *
 * @remarks
 * 현재 PDF 문서만 완전히 지원됩니다.
 * Office 문서(doc, docx, ppt, pptx, xls, xlsx)는 MIME 타입만 정의되어 있고
 * 실제 변환 기능은 구현되지 않았습니다.
 */
export interface DocumentTransformParams extends BaseTransformParams {
  // ===== 페이지 제어 (PDF) =====
  /** ✅ IMPLEMENTED - 특정 페이지 번호 추출 (PDF only) */
  page?: number;

  /** ✅ IMPLEMENTED - 페이지 범위 추출 (예: "1-5", "2,4,6") (PDF only) */
  pageRange?: string;

  // ===== 변환 옵션 =====
  /** ✅ IMPLEMENTED - DPI 해상도 (72, 150, 300 등) */
  dpi?: number;

  /** ✅ IMPLEMENTED - 썸네일 생성 (boolean 또는 너비 픽셀) */
  thumbnail?: boolean | number;

  /** ✅ IMPLEMENTED - 이미지로 변환 (png, jpg 지원) */
  toImage?: string;

  /** ✅ IMPLEMENTED - 출력 포맷 (PDF → PDF/JPG/PNG/WebP) */
  format?: 'pdf' | 'jpg' | 'png' | 'webp' | 'auto';

  // ===== 텍스트 및 메타데이터 추출 (Phase 2 추가) =====
  /** ✅ IMPLEMENTED - 텍스트 콘텐츠 추출 (PDF only) */
  extractText?: boolean;

  /** ✅ IMPLEMENTED - 메타데이터 추출 (제목, 작성자, 페이지 수 등) (PDF only) */
  extractMeta?: boolean;

  // ===== 이미지 변환 옵션 (Phase 2 추가) =====
  /** ✅ IMPLEMENTED - 페이지 회전 (90, 180, 270도) */
  rotate?: 90 | 180 | 270;

  /** ✅ IMPLEMENTED - 스케일 조정 (0.5 - 2.0) */
  scale?: number;

  /** ✅ IMPLEMENTED - 이미지 품질 (1-100, 이미지 변환 시 사용) */
  quality?: number;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface DocumentTransformResult extends BaseTransformResult {}

/**
 * 문서 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasDocumentTransform(params: DocumentTransformParams): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

import { BaseTransformQuery, BaseTransformResult } from '@/common/transform';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SpreadsheetTransformQuery extends BaseTransformQuery {}

/**
 * 스프레드시트 변환 파라미터
 * CSV 및 Excel 파일을 JSON으로 변환하거나 메타데이터를 추출하는 파라미터
 *
 * 구현 상태 범례:
 * - ✅ IMPLEMENTED: 완전히 구현됨
 * - 🚧 PLANNED: 구현 예정
 *
 * @remarks
 * 지원 포맷: .csv, .xlsx, .xls
 */
export interface SpreadsheetTransformParams {
  // ===== 시트 선택 =====
  /** ✅ IMPLEMENTED - 시트 이름 또는 인덱스 (0부터 시작) */
  sheet?: string | number;

  /** 🚧 PLANNED - 여러 시트 선택 (예: "0-2", "Sheet1,Sheet3") */
  sheetRange?: string;

  // ===== 셀 범위 =====
  /** ✅ IMPLEMENTED - 셀 범위 (예: "A1:D10") */
  range?: string;

  // ===== 출력 포맷 =====
  /** ✅ IMPLEMENTED - 출력 포맷 (json이 기본) */
  format?: 'json' | 'csv' | 'xlsx' | 'auto';

  // ===== 데이터 추출 옵션 =====
  /** ✅ IMPLEMENTED - 헤더만 추출 (컬럼 이름만 반환) */
  headersOnly?: boolean;

  /** ✅ IMPLEMENTED - 헤더 행 위치 (기본값: 1) */
  headerRow?: number;

  /** ✅ IMPLEMENTED - 특정 컬럼만 선택 (예: "A|C|E" 또는 "name|email") */
  columns?: string;

  // ===== 페이지네이션 =====
  /** ✅ IMPLEMENTED - 페이지 번호 (1부터 시작) */
  page?: number;

  /** ✅ IMPLEMENTED - 페이지당 행 개수 (기본값: 100) */
  limit?: number;

  // ===== 데이터 처리 옵션 =====
  /** ✅ IMPLEMENTED - 데이터 타입 자동 추론 (문자열 → 숫자/날짜 변환) */
  autoType?: boolean;

  /** ✅ IMPLEMENTED - 빈 행 자동 제거 */
  skipEmptyRows?: boolean;

  /** 🚧 PLANNED - 수식 포함 여부 */
  includeFormulas?: boolean;

  /** 🚧 PLANNED - 스타일 정보 포함 여부 */
  includeStyles?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SpreadsheetTransformResult extends BaseTransformResult {}

/**
 * 스프레드시트 JSON 응답 타입
 */
export interface SpreadsheetJsonResponse {
  /** 시트 이름 */
  sheet?: string;
  /** 전체 행 개수 */
  totalRows: number;
  /** 페이지네이션 정보 */
  pagination?: {
    page: number;
    limit: number;
    totalPages: number;
  };
  /** 헤더 (컬럼 이름) */
  headers: string[];
  /** 데이터 행 (headersOnly가 true면 빈 배열) */
  data: Record<string, unknown>[];
}

/**
 * 스프레드시트 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasSpreadsheetTransform(
  params: SpreadsheetTransformParams,
): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

/**
 * 컬럼 필터 문자열을 배열로 변환
 * @param columns 컬럼 문자열 (예: "A|C|E" 또는 "name|email")
 * @returns 컬럼 배열
 */
export function parseColumns(columns?: string): string[] | undefined {
  if (!columns) return undefined;
  return columns.split('|').map((col) => col.trim());
}

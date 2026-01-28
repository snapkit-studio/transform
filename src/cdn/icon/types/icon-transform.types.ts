import { BaseTransformQuery, BaseTransformResult } from '@/common/transform';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface IconTransformQuery extends BaseTransformQuery {}

/**
 * 아이콘 변환 파라미터
 * Icon 모듈에서 실제로 사용하는 파라미터만 정의
 */
export interface IconTransformParams {
  // ===== 크기 조정 =====
  /** 통일된 크기 (width, height 동시 설정) */
  size?: number;

  /** 너비 (픽셀) */
  width?: number;

  /** 높이 (픽셀) */
  height?: number;

  /** Device Pixel Ratio (1.0 ~ 4.0) - 고밀도 화면 지원 */
  dpr?: number;

  // ===== 색상 관련 =====
  /** 색상 변경 (hex, rgb, rgba, 색상 키워드) */
  color?: string;

  /** 채우기 색상 */
  fill?: string;

  /** 선 색상 */
  stroke?: string;

  /** 선 굵기 */
  strokeWidth?: number;

  // ===== SVG 최적화 =====
  /** SVGO 최적화 활성화 */
  optimize?: boolean;

  /** SVG 코드 압축 (공백 제거) */
  minify?: boolean;

  /** 메타데이터 제거 (title, desc 등) */
  removeMetadata?: boolean;

  // ===== ViewBox 조정 =====
  /** ViewBox 설정 (예: "0-0-24-24" 형식) */
  viewBox?: string;

  // ===== 출력 설정 =====
  /** 출력 포맷 (svg, png, webp, avif, datauri) */
  format?: 'svg' | 'png' | 'webp' | 'avif' | 'datauri';

  /** 품질 (1 ~ 100, 래스터 변환 시) */
  quality?: number;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface IconTransformResult extends BaseTransformResult {}

/**
 * 아이콘 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasIconTransform(params: IconTransformParams): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

/**
 * 색상 값이 유효한지 검증
 * @param color 검증할 색상 값
 * @returns 유효하면 true
 */
export function isValidColor(color: string): boolean {
  // Hex 색상 (3자리 또는 6자리)
  const hexPattern = /^#([0-9A-Fa-f]{3}){1,2}$/;
  if (hexPattern.test(color)) {
    return true;
  }

  // RGB/RGBA 패턴
  const rgbPattern =
    /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d.]+\s*)?\)$/;
  if (rgbPattern.test(color)) {
    return true;
  }

  // CSS 색상 키워드 (일부)
  const colorKeywords = [
    'primary',
    'secondary',
    'black',
    'white',
    'transparent',
    'red',
    'green',
    'blue',
    'yellow',
    'orange',
    'purple',
    'gray',
    'grey',
  ];
  if (colorKeywords.includes(color.toLowerCase())) {
    return true;
  }

  return false;
}

/**
 * ViewBox 문자열이 유효한지 검증
 * @param viewBox 검증할 ViewBox 문자열
 * @returns 유효하면 true
 */
export function isValidViewBox(viewBox: string): boolean {
  // "0-0-24-24" 형식 검증
  const parts = viewBox.split('-');
  if (parts.length !== 4) {
    return false;
  }

  return parts.every((part) => !isNaN(Number(part)));
}

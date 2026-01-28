/**
 * 선처리 최적화 파라미터 타입 정의
 *
 * 이 파일은 이미지 처리 전에 적용하여 메모리 사용량을 줄일 수 있는
 * 파라미터들의 타입을 정의합니다.
 *
 * 선처리 최적화의 목적:
 * - 대용량 이미지(50MB+)도 리사이징/추출 후 버퍼 처리 가능하게 함
 * - 포맷 변환(WebP, AVIF 등) 적용 범위 확대
 */

import type { ResizeOptions } from 'sharp';

/**
 * 리사이즈 선처리 파라미터
 *
 * width/height가 원본보다 작을 때만 크기 감소 효과가 있음
 * (dpr은 크기를 늘리는 역할이므로 제외)
 */
export interface ResizePreProcessParams {
  /** 출력 너비 (픽셀) */
  width?: number;
  /** 출력 높이 (픽셀) */
  height?: number;
  /** 리사이즈 맞춤 방식 */
  fit?: ResizeOptions['fit'];
}

/**
 * 영역 추출 선처리 파라미터
 *
 * 이미지의 특정 영역만 추출하여 크기 감소
 */
export interface ExtractPreProcessParams {
  /** 추출 시작 X 좌표 (백분율 0-100) */
  x: number;
  /** 추출 시작 Y 좌표 (백분율 0-100) */
  y: number;
  /** 추출 영역 너비 (백분율 0-100) */
  width: number;
  /** 추출 영역 높이 (백분율 0-100) */
  height: number;
}

/**
 * 선처리 최적화 파라미터 통합 타입
 *
 * 이 파라미터들은 이미지 처리 전에 적용하면 메모리 사용량을 줄일 수 있음:
 * - resize: 픽셀 수 직접 감소 (width/height가 원본보다 작을 때)
 * - extract: 특정 영역만 추출하여 크기 감소
 */
export interface PreProcessOptimizationParams {
  /** 리사이징 파라미터 - 픽셀 수 직접 감소 */
  resize?: ResizePreProcessParams;
  /** 영역 추출 파라미터 - 특정 영역만 추출 */
  extract?: ExtractPreProcessParams;
}

/**
 * 원본 이미지 메타데이터
 *
 * 예상 크기 계산에 필요한 원본 정보
 */
export interface OriginalImageMetadata {
  /** 원본 파일 크기 (bytes) */
  fileSize: number;
  /** 원본 너비 (픽셀) */
  width: number;
  /** 원본 높이 (픽셀) */
  height: number;
  /** 애니메이션 프레임 수 (GIF/WebP) */
  frameCount?: number;
}

/**
 * 예상 출력 크기 계산 결과
 */
export interface SizeEstimation {
  /** 예상 출력 크기 (bytes) */
  estimatedBytes: number;
  /** 예상 출력 픽셀 수 */
  estimatedPixels: number;
  /** 크기 감소 비율 (0.0 ~ 1.0, 예: 0.3 = 30% 크기로 감소) */
  reductionRatio: number;
  /** 버퍼 임계값 이내 여부 */
  isWithinBufferThreshold: boolean;
}

/**
 * 선처리 최적화 분석 결과
 */
export interface PreProcessAnalysis {
  /** 선처리 최적화 가능 여부 (크기 감소 효과가 있는지) */
  canOptimize: boolean;
  /** 추출된 선처리 파라미터 */
  params: PreProcessOptimizationParams;
  /** 선처리 파라미터가 하나라도 존재하는지 */
  hasPreProcessParams: boolean;
  /** 최적화 불가 사유 (canOptimize가 false일 때) */
  reason?: string;
}

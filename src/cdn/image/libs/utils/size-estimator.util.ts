/**
 * 선처리 최적화 예상 크기 계산 유틸리티
 *
 * 대용량 이미지에 리사이징/추출 파라미터가 있을 때
 * 예상 출력 크기를 계산하여 버퍼링 처리 가능 여부를 판단
 */

import type { ImageTransformParams } from '@/libs/types/image-transform.types';
import type {
  PreProcessOptimizationParams,
  PreProcessAnalysis,
  SizeEstimation,
  OriginalImageMetadata,
} from '../types/pre-process-params.types';

/**
 * ImageTransformParams에서 선처리 최적화 파라미터 추출
 *
 * @param params - 이미지 변환 파라미터
 * @returns 선처리 최적화 분석 결과
 */
export function extractPreProcessParams(
  params: ImageTransformParams,
): PreProcessAnalysis {
  const preProcessParams: PreProcessOptimizationParams = {};
  let hasPreProcessParams = false;

  // 1. 리사이즈 파라미터 추출 (width, height)
  if (params.width !== undefined || params.height !== undefined) {
    preProcessParams.resize = {
      width: params.width,
      height: params.height,
      fit: params.fit,
    };
    hasPreProcessParams = true;
  }

  // 2. 영역 추출 파라미터 추출
  if (params.extract !== undefined) {
    preProcessParams.extract = {
      x: params.extract.x,
      y: params.extract.y,
      width: params.extract.width,
      height: params.extract.height,
    };
    hasPreProcessParams = true;
  }

  return {
    canOptimize: hasPreProcessParams,
    params: preProcessParams,
    hasPreProcessParams,
    reason: hasPreProcessParams ? undefined : 'no-pre-process-params',
  };
}

/**
 * 리사이즈 후 예상 크기 계산
 *
 * @param originalWidth - 원본 너비
 * @param originalHeight - 원본 높이
 * @param targetWidth - 목표 너비 (undefined면 비율 유지)
 * @param targetHeight - 목표 높이 (undefined면 비율 유지)
 * @param fit - 리사이즈 맞춤 방식
 * @returns [출력 너비, 출력 높이]
 */
function calculateResizedDimensions(
  originalWidth: number,
  originalHeight: number,
  targetWidth?: number,
  targetHeight?: number,
  fit?: string,
): [number, number] {
  // 리사이즈 파라미터가 없으면 원본 크기 반환
  if (targetWidth === undefined && targetHeight === undefined) {
    return [originalWidth, originalHeight];
  }

  const aspectRatio = originalWidth / originalHeight;

  // width만 지정된 경우
  if (targetWidth !== undefined && targetHeight === undefined) {
    const outputWidth = Math.min(targetWidth, originalWidth);
    const outputHeight = Math.round(outputWidth / aspectRatio);
    return [outputWidth, outputHeight];
  }

  // height만 지정된 경우
  if (targetWidth === undefined && targetHeight !== undefined) {
    const outputHeight = Math.min(targetHeight, originalHeight);
    const outputWidth = Math.round(outputHeight * aspectRatio);
    return [outputWidth, outputHeight];
  }

  // 둘 다 지정된 경우 fit 방식에 따라 계산
  const safeTargetWidth = targetWidth!;
  const safeTargetHeight = targetHeight!;

  switch (fit) {
    case 'cover':
      // 영역을 완전히 채움 (크롭 발생 가능)
      return [
        Math.min(safeTargetWidth, originalWidth),
        Math.min(safeTargetHeight, originalHeight),
      ];

    case 'fill':
      // 강제로 맞춤 (비율 변경)
      return [
        Math.min(safeTargetWidth, originalWidth),
        Math.min(safeTargetHeight, originalHeight),
      ];

    case 'outside': {
      // 영역 밖으로 맞춤 (더 큰 쪽 기준)
      const scale = Math.max(
        safeTargetWidth / originalWidth,
        safeTargetHeight / originalHeight,
      );
      // 업스케일 방지
      if (scale >= 1) return [originalWidth, originalHeight];
      return [
        Math.round(originalWidth * scale),
        Math.round(originalHeight * scale),
      ];
    }

    case 'contain':
    case 'inside':
    default: {
      // 영역 안에 맞춤 (비율 유지, 작은 쪽 기준)
      const scale = Math.min(
        safeTargetWidth / originalWidth,
        safeTargetHeight / originalHeight,
      );
      // 업스케일 방지
      if (scale >= 1) return [originalWidth, originalHeight];
      return [
        Math.round(originalWidth * scale),
        Math.round(originalHeight * scale),
      ];
    }
  }
}

/**
 * 영역 추출 후 예상 크기 계산
 *
 * @param originalWidth - 원본 너비
 * @param originalHeight - 원본 높이
 * @param extract - 추출 영역 (백분율 기반)
 * @returns [출력 너비, 출력 높이]
 */
function calculateExtractedDimensions(
  originalWidth: number,
  originalHeight: number,
  extract: { x: number; y: number; width: number; height: number },
): [number, number] {
  // 백분율 기반이므로 실제 픽셀로 변환
  const extractWidth = Math.round((extract.width / 100) * originalWidth);
  const extractHeight = Math.round((extract.height / 100) * originalHeight);

  return [extractWidth, extractHeight];
}

/**
 * 선처리 후 예상 출력 크기 계산
 *
 * @param metadata - 원본 이미지 메타데이터
 * @param preProcessParams - 선처리 최적화 파라미터
 * @param bufferThreshold - 버퍼 처리 임계값 (bytes)
 * @param safetyMargin - 안전 마진 (예: 1.3 = 30% 여유)
 * @returns 예상 크기 계산 결과
 */
export function estimateOutputSize(
  metadata: OriginalImageMetadata,
  preProcessParams: PreProcessOptimizationParams,
  bufferThreshold: number,
  safetyMargin: number = 1.3,
): SizeEstimation {
  const { fileSize, width, height, frameCount = 1 } = metadata;

  // 원본 픽셀 수
  const originalPixels = width * height * frameCount;

  // 1. 리사이즈 적용
  let [outputWidth, outputHeight] = [width, height];
  if (preProcessParams.resize) {
    [outputWidth, outputHeight] = calculateResizedDimensions(
      width,
      height,
      preProcessParams.resize.width,
      preProcessParams.resize.height,
      preProcessParams.resize.fit,
    );
  }

  // 2. 영역 추출 적용 (리사이즈 후 적용되는 것이 아니라 원본 기준)
  // 실제 Sharp에서는 extract가 먼저 적용됨
  if (preProcessParams.extract) {
    // extract가 있으면 extract 결과를 기준으로 함
    [outputWidth, outputHeight] = calculateExtractedDimensions(
      width,
      height,
      preProcessParams.extract,
    );

    // extract 후 리사이즈가 있으면 추가 적용
    if (preProcessParams.resize) {
      [outputWidth, outputHeight] = calculateResizedDimensions(
        outputWidth,
        outputHeight,
        preProcessParams.resize.width,
        preProcessParams.resize.height,
        preProcessParams.resize.fit,
      );
    }
  }

  // 예상 출력 픽셀 수
  const estimatedPixels = outputWidth * outputHeight * frameCount;

  // 픽셀 비율 기반 예상 크기 계산
  // 예상크기 = 원본크기 × (출력픽셀수 / 입력픽셀수)
  const reductionRatio =
    originalPixels > 0 ? estimatedPixels / originalPixels : 1;
  const estimatedBytes = Math.round(fileSize * reductionRatio);

  // 버퍼 임계값 체크 (안전 마진 적용)
  const adjustedThreshold = bufferThreshold / safetyMargin;
  const isWithinBufferThreshold = estimatedBytes <= adjustedThreshold;

  return {
    estimatedBytes,
    estimatedPixels,
    reductionRatio,
    isWithinBufferThreshold,
  };
}

/**
 * 선처리 최적화 적용 가능 여부 종합 판단
 *
 * @param params - 이미지 변환 파라미터
 * @param metadata - 원본 이미지 메타데이터
 * @param bufferThreshold - 버퍼 처리 임계값 (bytes)
 * @param maxInputSize - 최대 입력 크기 (이 이상은 예측 미적용)
 * @param safetyMargin - 안전 마진
 * @returns 버퍼링 처리로 전환 가능 여부와 예상 크기
 */
export function canOptimizeWithPreProcess(
  params: ImageTransformParams,
  metadata: OriginalImageMetadata,
  bufferThreshold: number,
  maxInputSize: number,
  safetyMargin: number = 1.3,
): {
  canOptimize: boolean;
  estimation: SizeEstimation | null;
  analysis: PreProcessAnalysis;
  reason: string;
} {
  // 1. 최대 입력 크기 체크 (너무 큰 파일은 예측 미적용)
  if (metadata.fileSize > maxInputSize) {
    return {
      canOptimize: false,
      estimation: null,
      analysis: {
        canOptimize: false,
        params: {},
        hasPreProcessParams: false,
        reason: 'input-too-large',
      },
      reason: `Input size (${formatBytes(metadata.fileSize)}) exceeds max input size (${formatBytes(maxInputSize)})`,
    };
  }

  // 2. 선처리 파라미터 추출
  const analysis = extractPreProcessParams(params);

  if (!analysis.hasPreProcessParams) {
    return {
      canOptimize: false,
      estimation: null,
      analysis,
      reason: 'No pre-process optimization params (resize, extract)',
    };
  }

  // 3. 예상 크기 계산
  const estimation = estimateOutputSize(
    metadata,
    analysis.params,
    bufferThreshold,
    safetyMargin,
  );

  // 4. 버퍼 임계값 이내인지 확인
  if (!estimation.isWithinBufferThreshold) {
    return {
      canOptimize: false,
      estimation,
      analysis,
      reason: `Estimated size (${formatBytes(estimation.estimatedBytes)}) exceeds buffer threshold (${formatBytes(bufferThreshold / safetyMargin)})`,
    };
  }

  return {
    canOptimize: true,
    estimation,
    analysis,
    reason: `Pre-process optimization available: ${formatBytes(metadata.fileSize)} → ${formatBytes(estimation.estimatedBytes)} (${Math.round(estimation.reductionRatio * 100)}%)`,
  };
}

/**
 * 바이트를 읽기 쉬운 형식으로 변환
 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

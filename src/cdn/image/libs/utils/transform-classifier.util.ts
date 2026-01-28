import type { ImageTransformParams } from '@/libs/types/image-transform.types';

/**
 * 변환 분류 결과
 */
export interface TransformClassification {
  /** 모든 변환이 스트리밍 가능한지 여부 */
  isStreamable: boolean;
  /** 스트리밍 가능한 파라미터들 */
  streamableParams: Partial<ImageTransformParams>;
  /** 버퍼가 필요한 파라미터들 */
  bufferRequiredParams: Partial<ImageTransformParams>;
  /** 스트리밍 가능한 파라미터가 존재하는지 여부 */
  hasStreamableParams: boolean;
  /** 스트리밍 불가능한 이유 (버퍼 필수 파라미터가 있는 경우) */
  reason?: string;
}

/**
 * 버퍼가 필요한 파라미터 목록
 *
 * 이 파라미터들은 전체 이미지 버퍼 또는 메타데이터가 필요합니다:
 * - extract: 원본 이미지 크기를 알아야 좌표 계산 가능 (백분율 기반)
 * - colors: GIF 팔레트 최적화에 전체 이미지 분석 필요
 * - dither: 디더링에 전체 이미지 색상 정보 필요
 */
export const BUFFER_REQUIRED_PARAMS = ['extract', 'colors', 'dither'] as const;

/**
 * 비디오 포맷 목록 (GIF → Video 변환용)
 * FFmpeg가 전체 버퍼를 필요로 함
 */
export const VIDEO_FORMATS = ['mp4', 'webm'] as const;

export type BufferRequiredParam = (typeof BUFFER_REQUIRED_PARAMS)[number];

/**
 * 변환 파라미터를 스트리밍 가능/불가능으로 분류합니다.
 *
 * @param params 변환 파라미터
 * @returns 분류 결과
 *
 * @example
 * ```typescript
 * // 스트리밍 가능한 경우
 * const result = classifyTransformParams({ width: 800, format: 'webp' });
 * // { isStreamable: true, streamableParams: { width: 800, format: 'webp' }, ... }
 *
 * // 스트리밍 불가능한 경우
 * const result = classifyTransformParams({ extract: { x: 0, y: 0, width: 100, height: 100 } });
 * // { isStreamable: false, bufferRequiredParams: { extract: ... }, reason: '...' }
 * ```
 */
export function classifyTransformParams(
  params: ImageTransformParams,
): TransformClassification {
  const streamableParams: Partial<ImageTransformParams> = {};
  const bufferRequiredParams: Partial<ImageTransformParams> = {};

  // 비디오 포맷 변환은 FFmpeg가 전체 버퍼를 필요로 함
  const isVideoFormat =
    params.format && VIDEO_FORMATS.includes(params.format as 'mp4' | 'webm');

  for (const [key, value] of Object.entries(params)) {
    // undefined 또는 false 값은 무시
    if (value === undefined || value === false) {
      continue;
    }

    // 버퍼 필수 파라미터인지 확인
    if (BUFFER_REQUIRED_PARAMS.includes(key as BufferRequiredParam)) {
      (bufferRequiredParams as Record<string, unknown>)[key] = value;
    } else if (key === 'format' && isVideoFormat) {
      // 비디오 포맷은 버퍼 필수로 분류
      (bufferRequiredParams as Record<string, unknown>)[key] = value;
    } else {
      (streamableParams as Record<string, unknown>)[key] = value;
    }
  }

  const hasBufferRequired = Object.keys(bufferRequiredParams).length > 0;
  const hasStreamable = Object.keys(streamableParams).length > 0;

  return {
    // 버퍼 필수 파라미터가 없고, 스트리밍 가능 파라미터가 있어야 스트리밍 가능
    isStreamable: !hasBufferRequired && hasStreamable,
    streamableParams,
    bufferRequiredParams,
    hasStreamableParams: hasStreamable,
    reason: hasBufferRequired
      ? `Buffer required for: ${Object.keys(bufferRequiredParams).join(', ')}`
      : undefined,
  };
}

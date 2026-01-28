import { TransformFailureReason } from '@/common/transform/transform.types';

/**
 * 분류된 에러 정보
 */
export interface ClassifiedError {
  /** 에러 카테고리 */
  reason: TransformFailureReason;
  /** 사용자 친화적 에러 메시지 (영어) */
  message: string;
  /** 문제 해결 방법 제안 */
  suggestion?: string;
  /** 기술적 상세 정보 (Sentry용) */
  technicalDetails?: string;
}

/**
 * 에러 패턴 정의
 */
interface ErrorPattern {
  /** 에러 메시지 매칭 패턴 (정규식) */
  pattern: RegExp;
  /** 에러 카테고리 */
  reason: TransformFailureReason;
  /** 메시지 생성 함수 */
  getMessage: (error: Error) => string;
  /** 제안 생성 함수 */
  getSuggestion?: (error: Error) => string;
}

/**
 * Sharp 에러 패턴 목록
 * 우선순위가 높은 순서로 정렬 (위에서부터 매칭)
 *
 * 패턴 작성 근거: sharp-error-reproduction.spec.ts에서 실제 재현한 에러 메시지
 * Sharp 버전: v0.33.x 기준
 */
const ERROR_PATTERNS: ErrorPattern[] = [
  // WebP/AVIF 출력 포맷 크기 제한 초과
  // 실제 메시지: "Processed image is too large for the WebP format"
  // 발생 조건: 이미 변환된 이미지가 출력 포맷의 제한을 초과할 때
  // 참고: 사용자 보고 실제 케이스
  {
    pattern:
      /Processed image.*too large.*WebP|Processed image.*too large.*AVIF/i,
    reason: 'image-too-large-for-format',
    getMessage: (error) => error.message,
    getSuggestion: () =>
      'Use PNG or JPEG format instead, or reduce image dimensions',
  },

  // 입력 이미지 픽셀 제한 초과
  // 실제 메시지: "Input image exceeds pixel limit"
  // 발생 조건: Sharp의 MAX_INPUT_PIXELS(기본 268,435,456) 초과
  // 재현: 16384x16384 이상 이미지 생성 시도
  {
    pattern: /Input image exceeds pixel limit/i,
    reason: 'image-too-large-for-format',
    getMessage: () =>
      'Input image exceeds pixel limit (maximum 268,435,456 pixels)',
    getSuggestion: () =>
      'Reduce image dimensions or increase Sharp pixel limit configuration',
  },

  // 손상된 이미지 - corrupt header
  // 실제 메시지: "Input buffer has corrupt header: VipsJpeg: premature end of JPEG image"
  //             "Input buffer has corrupt header: pngload_buffer: end of stream"
  // 발생 조건: 이미지 파일 헤더나 데이터 손상
  // 재현: 불완전한 JPEG/PNG 데이터
  {
    pattern: /corrupt header|premature end|end of stream/i,
    reason: 'corrupted-image',
    getMessage: () => 'The image file is corrupted or incomplete',
    getSuggestion: () =>
      'Please check the image file integrity and try again with a valid image',
  },

  // 지원하지 않는 포맷
  // 실제 메시지: "Input buffer contains unsupported image format"
  // 발생 조건: Sharp이 지원하지 않는 포맷 또는 잘못된 데이터
  // 재현: BMP 파일, 랜덤 데이터
  {
    pattern: /unsupported image format/i,
    reason: 'unsupported-format',
    getMessage: () => 'Unsupported or invalid image format',
    getSuggestion: () =>
      'Please use a standard image format (JPEG, PNG, WebP, AVIF, GIF, TIFF)',
  },

  // 잘못된 파라미터 - Expected 패턴
  // 실제 메시지: "Expected positive integer for width but received -100 of type number"
  //             "Expected integer between 1 and 100 for quality but received 101 of type number"
  // 발생 조건: 파라미터 타입이나 범위가 잘못됨
  // 재현: 음수 width, 101 quality
  {
    pattern: /Expected .* but received/i,
    reason: 'invalid-parameters',
    getMessage: (error) => error.message,
    getSuggestion: () =>
      'Check the transformation parameters (width, height, quality, format) and ensure they are within valid ranges',
  },

  // 잘못된 영역 추출
  // 실제 메시지: "extract_area: bad extract area"
  // 발생 조건: extract 영역이 이미지 범위를 벗어남
  // 재현: 100x100 이미지에서 200x200 영역 추출 시도
  {
    pattern: /bad extract area|extract_area/i,
    reason: 'invalid-parameters',
    getMessage: () => 'Extract area exceeds image boundaries',
    getSuggestion: () =>
      'Ensure the extract area (left, top, width, height) is within the image dimensions',
  },

  // 메모리 부족
  // 실제 메시지: "ENOMEM: Cannot allocate memory", "vips__malloc: out of memory"
  // 발생 조건: 극도로 큰 이미지 처리 시 메모리 부족
  // 주의: 재현 어려움 (시스템 메모리 의존)
  {
    pattern: /ENOMEM|vips.*out of memory|Cannot allocate memory/i,
    reason: 'memory-limit-exceeded',
    getMessage: () => 'Insufficient memory to process this image',
    getSuggestion: () => 'Try reducing image size or use a smaller resolution',
  },

  // 일반적인 corrupt/malformed (낮은 우선순위)
  // 실제 사례에서 더 구체적인 패턴에 매칭되지 않은 경우
  {
    pattern: /corrupt|malformed/i,
    reason: 'corrupted-image',
    getMessage: () => 'The image file appears to be corrupted',
    getSuggestion: () => 'Please verify the image file and try again',
  },

  // 포맷 변환 실패 (일반)
  // 구체적인 패턴에 매칭되지 않은 변환 에러
  {
    pattern: /conversion.*fail|encode.*fail/i,
    reason: 'format-conversion-failed',
    getMessage: (error) => `Format conversion failed: ${error.message}`,
    getSuggestion: () =>
      'Try using a different output format or check the source image',
  },
];

/**
 * Sharp 에러를 분석하여 사용자 친화적 에러로 분류
 *
 * @param error - Sharp에서 발생한 에러 객체
 * @returns 분류된 에러 정보
 *
 * @example
 * ```typescript
 * try {
 *   await sharp(buffer).webp().toBuffer();
 * } catch (error) {
 *   const classified = classifySharpError(error as Error);
 *   console.log(classified.message); // "Image dimensions exceed WebP format limit (16383x16383)"
 *   console.log(classified.suggestion); // "Use PNG or JPEG format instead..."
 * }
 * ```
 */
export function classifySharpError(error: Error): ClassifiedError {
  const errorMessage = error.message || '';

  // 에러 패턴 매칭
  for (const pattern of ERROR_PATTERNS) {
    if (pattern.pattern.test(errorMessage)) {
      return {
        reason: pattern.reason,
        message: pattern.getMessage(error),
        suggestion: pattern.getSuggestion?.(error),
        technicalDetails: error.stack,
      };
    }
  }

  // 매칭되지 않은 에러는 fallback
  return {
    reason: 'transform-failed',
    message: 'Image transformation failed due to an unexpected error',
    suggestion: 'Please try again or contact support if the issue persists',
    technicalDetails: error.stack,
  };
}

/**
 * 특정 에러 타입인지 확인하는 헬퍼 함수
 *
 * @param error - 확인할 에러 객체
 * @param reason - 확인할 에러 카테고리
 * @returns 해당 에러 타입 여부
 */
export function isErrorType(
  error: Error,
  reason: TransformFailureReason,
): boolean {
  const classified = classifySharpError(error);
  return classified.reason === reason;
}

/**
 * WebP 크기 제한 초과 에러인지 확인
 */
export function isWebPSizeError(error: Error): boolean {
  return isErrorType(error, 'image-too-large-for-format');
}

/**
 * 메모리 부족 에러인지 확인
 */
export function isMemoryError(error: Error): boolean {
  return isErrorType(error, 'memory-limit-exceeded');
}

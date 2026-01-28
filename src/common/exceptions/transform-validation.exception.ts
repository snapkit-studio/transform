import { BadRequestException } from '@nestjs/common';

/**
 * Transform 파라미터 검증 에러 코드
 */
export enum TransformErrorCode {
  /** 파라미터 타입 오류 (예: 문자열 → 숫자 파싱 실패) */
  INVALID_PARAMETER_TYPE = 'INVALID_PARAMETER_TYPE',

  /** 파라미터 값이 허용 범위를 벗어남 */
  PARAMETER_OUT_OF_RANGE = 'PARAMETER_OUT_OF_RANGE',

  /** Enum 타입 파라미터의 값이 허용 목록에 없음 */
  INVALID_ENUM_VALUE = 'INVALID_ENUM_VALUE',

  /** 파라미터 형식 오류 (예: extract의 x-y-w-h 형식) */
  INVALID_FORMAT = 'INVALID_FORMAT',

  /** 파라미터 간 충돌 (예: width + extract 동시 사용) */
  PARAMETER_CONFLICT = 'PARAMETER_CONFLICT',
}

/**
 * Transform 에러 상세 정보
 */
export interface TransformErrorDetails {
  /** 문제가 된 파라미터 키 */
  parameter: string;

  /** 입력된 값 */
  value: string | number;

  /** 허용된 값 목록 (enum 타입인 경우) */
  allowedValues?: string[];

  /** 허용된 범위 (number 타입인 경우) */
  allowedRange?: {
    min: number;
    max: number;
  };

  /** 추천 값 또는 해결책 */
  suggestion?: string;

  /** 관련 문서 URL */
  docsUrl?: string;
}

/**
 * Transform 파라미터 검증 예외
 *
 * Transform URL 파싱 및 검증 시 발생하는 에러를 구조화하여 전달합니다.
 *
 * @example
 * ```typescript
 * // DPR 값이 범위를 벗어난 경우
 * throw new TransformValidationException(
 *   TransformErrorCode.PARAMETER_OUT_OF_RANGE,
 *   {
 *     parameter: 'dpr',
 *     value: 5.0,
 *     allowedRange: { min: 1.0, max: 4.0 },
 *     suggestion: 'Try dpr:2.5',
 *     docsUrl: 'https://docs.example.com/transform/image#dpr'
 *   }
 * );
 * ```
 *
 * @example
 * ```typescript
 * // 포맷 값이 허용 목록에 없는 경우
 * throw new TransformValidationException(
 *   TransformErrorCode.INVALID_ENUM_VALUE,
 *   {
 *     parameter: 'format',
 *     value: 'bmp',
 *     allowedValues: ['webp', 'avif', 'png', 'jpeg', 'auto'],
 *     suggestion: 'Try format:webp',
 *     docsUrl: 'https://docs.example.com/transform/image#format'
 *   }
 * );
 * ```
 */
export class TransformValidationException extends BadRequestException {
  constructor(
    /** 에러 코드 */
    public readonly errorCode: TransformErrorCode,
    /** 에러 상세 정보 */
    public readonly details: TransformErrorDetails,
    /** 에러 메시지 (선택사항, 기본값 자동 생성) */
    message?: string,
  ) {
    const defaultMessage = `Invalid transform parameter: ${details.parameter}`;
    super({
      error: errorCode,
      message: message || defaultMessage,
      details,
    });
  }

  /**
   * 에러 응답 객체 생성
   */
  getResponse() {
    return {
      error: this.errorCode,
      message: this.message,
      details: this.details,
    };
  }
}

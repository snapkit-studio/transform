import { BaseTransformParams } from './transform.types';

/**
 * Transform 파라미터 검증 결과
 */
export interface ValidationResult {
  /** 검증 통과 여부 */
  isValid: boolean;

  /** 검증 실패 시 에러 메시지 배열 */
  errors?: string[];
}

/**
 * Transform 파라미터 검증 인터페이스
 *
 * 모든 CDN 리소스 타입(Image, Video, Audio, Document, Font)의 Validator가 구현해야 하는 계약
 *
 * 검증 책임:
 * - 파라미터 값 범위 검증
 * - 파라미터 조합 유효성 검증
 * - 리소스별 제약사항 검증
 *
 * @example
 * ```typescript
 * class ImageTransformValidator implements TransformValidator<ImageTransformParams> {
 *   validate(params: ImageTransformParams): ValidationResult {
 *     const errors: string[] = [];
 *
 *     // 너비 범위 검증
 *     if (params.width && (params.width < 1 || params.width > 8192)) {
 *       errors.push('Width must be between 1 and 8192');
 *     }
 *
 *     return {
 *       isValid: errors.length === 0,
 *       errors: errors.length > 0 ? errors : undefined,
 *     };
 *   }
 * }
 * ```
 */
export interface TransformValidator<TParams extends BaseTransformParams> {
  /**
   * Transform 파라미터 검증
   *
   * @param params - 검증할 파라미터 객체
   * @returns 검증 결과 (성공/실패 및 에러 메시지)
   */
  validate(params: TParams): ValidationResult;

  /**
   * 특정 파라미터만 검증 (선택적 구현)
   * 부분 검증이 필요한 경우 사용
   *
   * @param key - 검증할 파라미터 키
   * @param value - 검증할 파라미터 값
   * @returns 검증 결과
   */
  validateField?(key: keyof TParams, value: any): ValidationResult;
}

/**
 * 검증 규칙 정의 타입
 * Validator 구현 시 규칙 정의를 위한 헬퍼 타입
 */
export interface ValidationRule<T = any> {
  /** 규칙 이름 */
  name: string;

  /** 검증 함수 */
  validate: (value: T) => boolean;

  /** 에러 메시지 */
  message: string;
}

/**
 * 범위 검증 규칙 생성 헬퍼
 *
 * @param min - 최소값
 * @param max - 최대값
 * @param fieldName - 필드 이름 (에러 메시지용)
 * @returns 범위 검증 규칙
 *
 * @example
 * ```typescript
 * const widthRule = createRangeRule(1, 8192, 'width');
 * ```
 */
export function createRangeRule(
  min: number,
  max: number,
  fieldName: string,
): ValidationRule<number> {
  return {
    name: `${fieldName}_range`,
    validate: (value: number) => value >= min && value <= max,
    message: `${fieldName} must be between ${min} and ${max}`,
  };
}

/**
 * Enum 검증 규칙 생성 헬퍼
 *
 * @param allowedValues - 허용된 값 배열
 * @param fieldName - 필드 이름 (에러 메시지용)
 * @returns Enum 검증 규칙
 *
 * @example
 * ```typescript
 * const formatRule = createEnumRule(['webp', 'jpeg', 'png'], 'format');
 * ```
 */
export function createEnumRule<T>(
  allowedValues: T[],
  fieldName: string,
): ValidationRule<T> {
  return {
    name: `${fieldName}_enum`,
    validate: (value: T) => allowedValues.includes(value),
    message: `${fieldName} must be one of: ${allowedValues.join(', ')}`,
  };
}

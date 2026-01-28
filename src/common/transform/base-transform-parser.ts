import {
  BaseTransformParams,
  BaseTransformQuery,
  ParseOptions,
} from './transform.types';
import {
  TransformErrorCode,
  TransformValidationException,
} from '../exceptions/transform-validation.exception';
import { getTransformDocsUrl } from '../constants/docs-urls';

/**
 * Transform 파라미터 파서 추상 클래스
 *
 * 모든 CDN 리소스 타입(Image, Video, Audio, Document, Font)의 파서가 상속해야 하는 베이스 클래스
 *
 * 핵심 로직:
 * - transform 문자열을 콤마로 분리
 * - 각 옵션을 콜론으로 key:value 파싱
 * - Boolean 옵션 처리 (콜론이 없는 옵션)
 *
 * 하위 클래스에서 구현해야 할 메서드:
 * - parseBooleanOption(): 리소스별 Boolean 옵션 파싱
 * - parseKeyValueOption(): 리소스별 key:value 옵션 파싱
 *
 * @example
 * ```typescript
 * class ImageTransformParser extends BaseTransformParser<ImageTransformQuery, ImageTransformParams> {
 *   protected parseBooleanOption(key: string, params: ImageTransformParams): void {
 *     if (key === 'grayscale') params.grayscale = true;
 *   }
 *
 *   protected parseKeyValueOption(key: string, value: string, params: ImageTransformParams): void {
 *     if (key === 'w') params.width = parseInt(value, 10);
 *   }
 * }
 * ```
 */
export abstract class BaseTransformParser<
  TQuery extends BaseTransformQuery,
  TParams extends BaseTransformParams,
> {
  /**
   * Transform 쿼리 문자열을 파라미터 객체로 파싱
   *
   * @param query - HTTP 쿼리 파라미터
   * @param options - 파싱 옵션
   * @returns 파싱된 변환 파라미터
   *
   * @example
   * ```typescript
   * const parser = new ImageTransformParser();
   * const params = parser.parse({ transform: 'w:800,h:600,format:webp' });
   * // { width: 800, height: 600, format: 'webp' }
   * ```
   */

  parse(query: TQuery, _options: ParseOptions = {}): TParams {
    const params = this.createEmptyParams();

    // transform 파라미터가 없으면 빈 객체 반환
    if (!query.transform) {
      return params;
    }

    // 콤마로 구분된 각 옵션 파싱
    const optionsList = this.splitOptions(query.transform);

    for (const option of optionsList) {
      const trimmedOption = option.trim();
      if (!trimmedOption) continue;

      // 콜론으로 키와 값 분리
      const colonIndex = trimmedOption.indexOf(':');

      if (colonIndex === -1) {
        // 값이 없는 Boolean 옵션 (예: grayscale, flip, flop, dl)

        // 'dl' 플래그는 특별 처리 (원본 파일명 다운로드)
        if (trimmedOption === 'dl') {
          params.disposition = '1';
        } else {
          this.parseBooleanOption(trimmedOption, params);
        }
      } else {
        // 키:값 형식 (예: w:800, format:webp, dl:custom-name)
        const key = trimmedOption.substring(0, colonIndex);
        const value = trimmedOption.substring(colonIndex + 1);

        // 공통 파라미터 처리 (모든 리소스 타입에서 자동 지원)
        if (key === 'dl') {
          params.disposition = this.sanitizeFilename(value);
        } else {
          this.parseKeyValueOption(key, value, params);
        }
      }
    }

    return params;
  }

  /**
   * Transform 문자열을 콤마로 분리
   * 기본 구현은 단순 split이지만, 하위 클래스에서 복잡한 로직 구현 가능
   *
   * @param transform - Transform 파라미터 문자열
   * @returns 분리된 옵션 배열
   */
  protected splitOptions(transform: string): string[] {
    return transform.split(',');
  }

  /**
   * 빈 파라미터 객체 생성
   * 하위 클래스에서 오버라이드하여 기본값 설정 가능
   *
   * @returns 빈 파라미터 객체
   */
  protected createEmptyParams(): TParams {
    return {} as TParams;
  }

  /**
   * Boolean 옵션 파싱 (콜론이 없는 옵션)
   * 각 리소스 타입별로 구현해야 함
   *
   * @param key - 옵션 키 (예: "grayscale", "flip", "thumbnail")
   * @param params - 파싱된 파라미터 객체 (참조로 전달)
   *
   * @example
   * ```typescript
   * protected parseBooleanOption(key: string, params: ImageTransformParams): void {
   *   if (key === 'grayscale') params.grayscale = true;
   *   else if (key === 'flip') params.flip = true;
   * }
   * ```
   */
  protected abstract parseBooleanOption(key: string, params: TParams): void;

  /**
   * 키:값 형식의 옵션 파싱
   * 각 리소스 타입별로 구현해야 함
   *
   * @param key - 옵션 키 (예: "w", "format", "quality")
   * @param value - 옵션 값 (예: "800", "webp", "85")
   * @param params - 파싱된 파라미터 객체 (참조로 전달)
   *
   * @example
   * ```typescript
   * protected parseKeyValueOption(key: string, value: string, params: ImageTransformParams): void {
   *   switch (key) {
   *     case 'w':
   *       params.width = parseInt(value, 10);
   *       break;
   *     case 'format':
   *       params.format = value as ImageFormat;
   *       break;
   *   }
   * }
   * ```
   */
  protected abstract parseKeyValueOption(
    key: string,
    value: string,
    params: TParams,
  ): void;

  /**
   * 리소스 타입 반환 (하위 클래스에서 구현)
   * 에러 메시지 및 문서 URL 생성에 사용됨
   *
   * @returns 리소스 타입 (예: 'image', 'video', 'audio')
   *
   * @example
   * ```typescript
   * protected getResourceType(): string {
   *   return 'image';
   * }
   * ```
   */
  protected abstract getResourceType(): string;

  // ===== 에러 생성 메서드 =====

  /**
   * 파라미터 타입 파싱 실패 에러 생성
   *
   * @param parameter - 파라미터 키
   * @param value - 입력된 값
   * @param expectedType - 기대되는 타입
   * @param allowedValues - 허용된 값 목록 (enum인 경우)
   * @throws TransformValidationException
   *
   * @example
   * ```typescript
   * const parsed = this.parseInt(value);
   * if (parsed === undefined) {
   *   this.throwParsingError('width', value, 'number');
   * }
   * ```
   */
  protected throwParsingError(
    parameter: string,
    value: string,
    expectedType: 'number' | 'float' | 'enum' | 'format',
    allowedValues?: string[],
  ): never {
    const typeMessages = {
      number: 'Must be an integer (e.g., 800)',
      float: 'Must be a decimal number (e.g., 2.5)',
      enum: 'Must be one of the allowed values',
      format: 'Check the format specification',
    };

    throw new TransformValidationException(
      TransformErrorCode.INVALID_PARAMETER_TYPE,
      {
        parameter,
        value,
        ...(allowedValues && { allowedValues }),
        suggestion: typeMessages[expectedType] || 'Check the parameter format',
        docsUrl: this.getDocsUrl(parameter),
      },
      `Invalid ${parameter}: "${value}" is not a valid ${expectedType}`,
    );
  }

  /**
   * 파라미터 값 범위 초과 에러 생성
   *
   * @param parameter - 파라미터 키
   * @param value - 입력된 값
   * @param min - 최소값
   * @param max - 최대값
   * @throws TransformValidationException
   *
   * @example
   * ```typescript
   * if (dpr < 1.0 || dpr > 4.0) {
   *   this.throwRangeError('dpr', dpr, 1.0, 4.0);
   * }
   * ```
   */
  protected throwRangeError(
    parameter: string,
    value: number,
    min: number,
    max: number,
  ): never {
    const midpoint = (min + max) / 2;
    const suggestedValue =
      Number.isInteger(min) && Number.isInteger(max)
        ? Math.floor(midpoint)
        : midpoint.toFixed(1);

    throw new TransformValidationException(
      TransformErrorCode.PARAMETER_OUT_OF_RANGE,
      {
        parameter,
        value,
        allowedRange: { min, max },
        suggestion: `Try ${parameter}:${suggestedValue}`,
        docsUrl: this.getDocsUrl(parameter),
      },
      `Invalid ${parameter}: ${value} is out of range (${min} - ${max})`,
    );
  }

  /**
   * Enum 값 검증 실패 에러 생성
   *
   * @param parameter - 파라미터 키
   * @param value - 입력된 값
   * @param allowedValues - 허용된 값 목록
   * @throws TransformValidationException
   *
   * @example
   * ```typescript
   * const allowedFormats = ['webp', 'avif', 'png', 'jpeg'];
   * if (!allowedFormats.includes(format)) {
   *   this.throwEnumError('format', format, allowedFormats);
   * }
   * ```
   */
  protected throwEnumError(
    parameter: string,
    value: string,
    allowedValues: string[],
  ): never {
    throw new TransformValidationException(
      TransformErrorCode.INVALID_ENUM_VALUE,
      {
        parameter,
        value,
        allowedValues,
        suggestion: `Try ${parameter}:${allowedValues[0]}`,
        docsUrl: this.getDocsUrl(parameter),
      },
      `Invalid ${parameter}: "${value}" is not allowed (allowed: ${allowedValues.join(', ')})`,
    );
  }

  /**
   * 파라미터 형식 오류 에러 생성
   *
   * @param parameter - 파라미터 키
   * @param value - 입력된 값
   * @param expectedFormat - 기대되는 형식 설명
   * @throws TransformValidationException
   *
   * @example
   * ```typescript
   * if (!extractRegex.test(value)) {
   *   this.throwFormatError('extract', value, 'x-y-width-height (e.g., 10-20-100-200)');
   * }
   * ```
   */
  protected throwFormatError(
    parameter: string,
    value: string,
    expectedFormat: string,
  ): never {
    throw new TransformValidationException(
      TransformErrorCode.INVALID_FORMAT,
      {
        parameter,
        value,
        suggestion: `Format should be: ${expectedFormat}`,
        docsUrl: this.getDocsUrl(parameter),
      },
      `Invalid ${parameter} format: "${value}" (expected: ${expectedFormat})`,
    );
  }

  /**
   * 문서 URL 생성
   * 하위 클래스에서 오버라이드하여 리소스별 URL 제공 가능
   *
   * @param parameter - 파라미터 키
   * @returns 문서 URL
   */
  protected getDocsUrl(parameter: string): string {
    return getTransformDocsUrl(this.getResourceType(), parameter);
  }

  // ===== 유틸리티 메서드 (하위 클래스에서 사용 가능) =====

  /**
   * 정수 파싱 유틸리티 (Strict 모드 지원)
   * NaN 체크를 포함한 안전한 정수 파싱
   *
   * @param value - 파싱할 문자열
   * @param options - 파싱 옵션
   * @param options.strict - true면 파싱 실패 시 에러 발생
   * @param options.parameter - 에러 메시지용 파라미터 이름
   * @returns 파싱된 정수, 실패 시 undefined (strict가 false인 경우)
   * @throws TransformValidationException (strict가 true이고 파싱 실패 시)
   *
   * @example
   * ```typescript
   * // 기존 방식 (무음 실패)
   * const width = this.parseInt(value);
   *
   * // Strict 모드 (에러 발생)
   * const width = this.parseInt(value, { strict: true, parameter: 'width' });
   * ```
   */
  protected parseInt(
    value: string,
    options?: { strict?: boolean; parameter?: string },
  ): number | undefined {
    const parsed = parseInt(value, 10);
    if (isNaN(parsed)) {
      if (options?.strict && options.parameter) {
        this.throwParsingError(options.parameter, value, 'number');
      }
      return undefined;
    }
    return parsed;
  }

  /**
   * 실수 파싱 유틸리티 (Strict 모드 지원)
   * NaN 체크를 포함한 안전한 실수 파싱
   *
   * @param value - 파싱할 문자열
   * @param options - 파싱 옵션
   * @param options.strict - true면 파싱 실패 시 에러 발생
   * @param options.parameter - 에러 메시지용 파라미터 이름
   * @returns 파싱된 실수, 실패 시 undefined (strict가 false인 경우)
   * @throws TransformValidationException (strict가 true이고 파싱 실패 시)
   *
   * @example
   * ```typescript
   * // 기존 방식 (무음 실패)
   * const dpr = this.parseFloat(value);
   *
   * // Strict 모드 (에러 발생)
   * const dpr = this.parseFloat(value, { strict: true, parameter: 'dpr' });
   * ```
   */
  protected parseFloat(
    value: string,
    options?: { strict?: boolean; parameter?: string },
  ): number | undefined {
    const parsed = parseFloat(value);
    if (isNaN(parsed)) {
      if (options?.strict && options.parameter) {
        this.throwParsingError(options.parameter, value, 'float');
      }
      return undefined;
    }
    return parsed;
  }

  /**
   * 범위 검증 유틸리티 (Strict 모드 지원)
   * 값이 min ~ max 범위 내에 있는지 확인
   *
   * @param parameter - 파라미터 이름
   * @param value - 검증할 값
   * @param min - 최소값
   * @param max - 최대값
   * @param strict - true면 범위 초과 시 에러 발생
   * @returns 범위 내 여부
   * @throws TransformValidationException (strict가 true이고 범위 초과 시)
   *
   * @example
   * ```typescript
   * // 기존 방식 (무음 실패)
   * if (this.isInRange(dpr, 1.0, 4.0)) {
   *   params.dpr = dpr;
   * }
   *
   * // Strict 모드 (에러 발생)
   * if (this.validateRange('dpr', dpr, 1.0, 4.0, true)) {
   *   params.dpr = dpr;
   * }
   * ```
   */
  protected validateRange(
    parameter: string,
    value: number,
    min: number,
    max: number,
    strict: boolean = false,
  ): boolean {
    const isValid = value >= min && value <= max;
    if (!isValid && strict) {
      this.throwRangeError(parameter, value, min, max);
    }
    return isValid;
  }

  /**
   * Enum 검증 유틸리티 (Strict 모드 지원)
   * 값이 허용된 값 목록에 포함되는지 확인
   *
   * @param parameter - 파라미터 이름
   * @param value - 검증할 값
   * @param allowedValues - 허용된 값 배열
   * @param strict - true면 허용되지 않은 값일 때 에러 발생
   * @returns 허용된 값 여부
   * @throws TransformValidationException (strict가 true이고 허용되지 않은 값인 경우)
   *
   * @example
   * ```typescript
   * // 기존 방식 (무음 실패)
   * if (this.isAllowedValue(format, allowedFormats)) {
   *   params.format = format;
   * }
   *
   * // Strict 모드 (에러 발생)
   * if (this.validateEnum('format', format, allowedFormats, true)) {
   *   params.format = format;
   * }
   * ```
   */
  protected validateEnum<T extends string>(
    parameter: string,
    value: string,
    allowedValues: T[],
    strict: boolean = false,
  ): value is T {
    const isValid = (allowedValues as string[]).includes(value);
    if (!isValid && strict) {
      this.throwEnumError(parameter, value, allowedValues);
    }
    return isValid;
  }

  /**
   * 범위 검증 유틸리티 (레거시 호환성)
   * @deprecated validateRange 사용 권장
   */
  protected isInRange(value: number, min: number, max: number): boolean {
    return value >= min && value <= max;
  }

  /**
   * Enum 검증 유틸리티 (레거시 호환성)
   * @deprecated validateEnum 사용 권장
   */
  protected isAllowedValue<T extends string>(
    value: string,
    allowedValues: T[],
  ): value is T {
    return (allowedValues as string[]).includes(value);
  }

  /**
   * 파일명 보안 검증 및 정리
   * Content-Disposition 헤더용 파일명을 안전하게 처리
   *
   * 보안 처리:
   * - Path Traversal 방지 (../, /, \ 제거)
   * - 특수문자 필터링 (XSS 방지)
   * - 길이 제한 (255자)
   *
   * @param filename - 검증할 파일명
   * @returns 검증된 파일명 (빈 문자열인 경우 기본값 반환)
   *
   * @example
   * ```typescript
   * const safe = this.sanitizeFilename('../../../etc/passwd'); // 'etcpasswd'
   * const safe2 = this.sanitizeFilename('my<script>photo'); // 'myscriptphoto'
   * const safe3 = this.sanitizeFilename('내-사진'); // '내-사진'
   * ```
   */
  protected sanitizeFilename(filename: string): string {
    // 1. Path Traversal 방지
    let sanitized = filename.replace(/\.\./g, '');
    sanitized = sanitized.replace(/[/\\]/g, '');

    // 2. 위험한 문자 제거 (XSS 방지)
    // eslint-disable-next-line no-control-regex
    sanitized = sanitized.replace(/[<>:"|?*\x00-\x1F]/g, '');

    // 3. 최대 길이 제한 (255자)
    sanitized = sanitized.substring(0, 255);

    // 4. 공백 정리
    sanitized = sanitized.trim();

    // 5. 빈 문자열 방지
    return sanitized || '1';
  }
}

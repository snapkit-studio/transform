import {
  TransformErrorCode,
  TransformErrorDetails,
} from '../exceptions/transform-validation.exception';

/**
 * Transform 에러 HTTP 응답 형식
 *
 * @example
 * ```json
 * {
 *   "error": "PARAMETER_OUT_OF_RANGE",
 *   "message": "Invalid transform parameter: dpr",
 *   "details": {
 *     "parameter": "dpr",
 *     "value": 5.0,
 *     "allowedRange": { "min": 1.0, "max": 4.0 },
 *     "suggestion": "Try dpr:2.5",
 *     "docsUrl": "https://docs.example.com/transform/image#dpr"
 *   },
 *   "timestamp": "2025-01-15T10:30:00.000Z",
 *   "path": "/cdn/v1/image/org/test.jpg"
 * }
 * ```
 */
export interface TransformErrorResponse {
  /** 에러 코드 */
  error: TransformErrorCode;

  /** 에러 메시지 */
  message: string;

  /** 에러 상세 정보 */
  details: TransformErrorDetails;

  /** 에러 발생 시각 (ISO 8601) */
  timestamp: string;

  /** 요청 경로 */
  path: string;
}

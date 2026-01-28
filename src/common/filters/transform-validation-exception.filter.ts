import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
} from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import { TransformValidationException } from '../exceptions/transform-validation.exception';
import { TransformErrorResponse } from '../types/error-response.types';

/**
 * Transform 파라미터 검증 예외 전용 필터
 *
 * TransformValidationException을 catch하여 일관된 형식의 JSON 응답을 생성합니다.
 *
 * @example
 * 요청: GET /cdn/v1/image/test.jpg?transform=dpr:5.0
 *
 * 응답 400:
 * ```json
 * {
 *   "error": "PARAMETER_OUT_OF_RANGE",
 *   "message": "Invalid dpr: 5.0 is out of range (1 - 4)",
 *   "details": {
 *     "parameter": "dpr",
 *     "value": 5.0,
 *     "allowedRange": { "min": 1.0, "max": 4.0 },
 *     "suggestion": "Try dpr:2.5",
 *     "docsUrl": "https://docs.example.com/transform/image#dpr"
 *   },
 *   "timestamp": "2025-01-15T10:30:00.000Z",
 *   "path": "/cdn/v1/image/test.jpg"
 * }
 * ```
 */
@Catch(TransformValidationException)
export class TransformValidationExceptionFilter
  implements ExceptionFilter<TransformValidationException>
{
  catch(exception: TransformValidationException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    const errorResponse: TransformErrorResponse = {
      error: exception.errorCode,
      message: exception.message,
      details: exception.details,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    response.status(HttpStatus.BAD_REQUEST).send(errorResponse);
  }
}

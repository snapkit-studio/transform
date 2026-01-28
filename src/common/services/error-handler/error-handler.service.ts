import { Injectable } from '@nestjs/common';
import { FastifyReply } from 'fastify';
import * as Sentry from '@sentry/nestjs';
import { LoggerService } from '@/logger/logger.service';
import { ErrorContext, PerformanceWarningContext } from './types';
import { TransformFailureReason } from '@/common/transform/transform.types';

/**
 * ErrorHandlerService
 *
 * 에러 핸들링 및 모니터링을 중앙화하는 서비스
 *
 * 주요 기능:
 * - 에러 타입 분류 (S3 NotFound, Timeout 등)
 * - Sentry 에러 보고 (자동 필터링 포함)
 * - HTTP 에러 응답 생성
 * - 성능 경고 모니터링
 *
 * 모든 리소스 컨트롤러(image, video, audio, document, font)에서 공통으로 사용됨
 */
@Injectable()
export class ErrorHandlerService {
  constructor(private readonly logger: LoggerService) {}
  /**
   * S3 NoSuchKey 에러 감지
   *
   * AWS SDK v2와 v3 모두 지원:
   * - v2: error.name === 'NoSuchKey'
   * - v3: error.$metadata?.httpStatusCode === 404
   *
   * @param error - 검사할 에러 객체
   * @returns S3 NotFound 에러 여부
   */
  isS3NotFoundError(error: unknown): boolean {
    // Error 인스턴스인 경우
    if (error instanceof Error) {
      const errorWithMetadata = error as {
        name?: string;
        $metadata?: { httpStatusCode?: number };
      };

      return (
        error.name === 'NoSuchKey' ||
        errorWithMetadata.$metadata?.httpStatusCode === 404
      );
    }

    // Error 인스턴스가 아닌 객체인 경우 (AWS SDK v3 스타일)
    const errorObj = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };

    return (
      errorObj.name === 'NoSuchKey' ||
      errorObj.$metadata?.httpStatusCode === 404
    );
  }

  /**
   * 타임아웃 에러 감지
   *
   * 다음 조건 중 하나라도 만족하면 타임아웃 에러로 판단:
   * - error.name === 'AbortError' (AbortController에 의한 타임아웃)
   * - error.name === 'TimeoutError'
   * - 에러 메시지에 'timeout' 또는 'timed out' 포함
   *
   * @param error - 검사할 에러 객체
   * @returns 타임아웃 에러 여부
   */
  isTimeoutError(error: unknown): boolean {
    if (!(error instanceof Error)) {
      return false;
    }

    // AbortError 또는 TimeoutError 체크
    if (error.name === 'AbortError' || error.name === 'TimeoutError') {
      return true;
    }

    // 메시지에서 timeout 키워드 체크
    const message = error.message.toLowerCase();
    return message.includes('timeout') || message.includes('timed out');
  }

  /**
   * Sentry에 에러 보고
   *
   * S3 NotFound 에러는 자동 필터링됨 (404는 정상적인 시나리오)
   * 타임아웃 에러는 특별한 태그 추가
   *
   * @param error - 보고할 에러
   * @param context - 추가 컨텍스트 정보
   */
  captureException(error: unknown, context: ErrorContext): void {
    // S3 NotFound 에러는 보고하지 않음 (일반적인 404)
    if (this.isS3NotFoundError(error)) {
      return;
    }

    // 타임아웃 여부 확인
    const isTimeout = this.isTimeoutError(error);

    // Sentry에 보고
    Sentry.captureException(error, {
      tags: {
        component: context.component,
        error_type: context.errorType,
        ...(isTimeout && { is_timeout: 'true' }),
        ...context.tags,
      },
      contexts: {
        ...(context.extra && { extra: context.extra }),
      },
    });
  }

  /**
   * 장시간 처리에 대한 성능 경고를 Sentry에 보고
   *
   * CloudFront 타임아웃 (30초) 위험이 있는 처리에 대해 경고
   *
   * @param context - 성능 경고 컨텍스트
   */
  capturePerformanceWarning(context: PerformanceWarningContext): void {
    // 콘솔 로그
    this.logger.warn('⚠️  장시간 처리 감지 (504 위험)', {
      context: 'ErrorHandlerService',
      totalDuration: `${context.totalDuration}ms`,
      fetchDuration: `${context.fetchDuration}ms`,
      transformDuration: `${context.transformDuration}ms`,
      resourceKey: context.resourceKey,
      format: context.format,
      resourceSize: context.resourceSize,
    });

    // Sentry에 성능 이슈 보고
    Sentry.captureMessage('리소스 처리 시간 초과 경고', {
      level: 'warning',
      tags: {
        component: context.component,
        performance: 'slow-processing',
        ...(context.format && { format: context.format }),
      },
      extra: {
        totalDuration: context.totalDuration,
        fetchDuration: context.fetchDuration,
        transformDuration: context.transformDuration,
        resourceKey: context.resourceKey,
        ...(context.resourceSize && { resourceSize: context.resourceSize }),
      },
    });
  }

  /**
   * HTTP 에러 응답 전송
   *
   * - S3 NotFound: 404 응답
   * - 기타 에러: 500 응답
   *
   * @param res - Fastify 응답 객체
   * @param error - 에러 객체
   * @param resourceType - 리소스 타입 (예: 'Image', 'Video')
   */
  sendErrorResponse(
    res: FastifyReply,
    error: unknown,
    resourceType: string,
  ): void {
    if (this.isS3NotFoundError(error)) {
      // 404 에러: 간결한 응답 (시스템 정보 노출 방지)
      // 리소스 타입을 소문자로 변환하여 메시지 생성
      const formattedType =
        resourceType.charAt(0).toUpperCase() +
        resourceType.slice(1).toLowerCase();
      res.status(404).send(`${formattedType} not found`);
      return;
    }

    // 기타 서버 에러: 일반 메시지 반환 (에러 객체 직접 노출 방지)
    res.status(500).send('Internal server error');
  }

  /**
   * Fallback 응답 전송 (원본 리소스 반환)
   *
   * 변환 실패 시 원본 버퍼를 그대로 반환하며,
   * 클라이언트가 실패를 인지할 수 있도록 헤더 추가
   *
   * @param res - Fastify 응답 객체
   * @param buffer - 원본 리소스 버퍼
   * @param reason - 변환 실패 사유 (기본값: 'transform-failed')
   */
  sendFallbackResponse(
    res: FastifyReply,
    buffer: Buffer,
    reason: TransformFailureReason = 'transform-failed',
  ): void {
    res.header('x-transform-transform-failed', 'true');
    res.header('X-Transform-Reason', reason);
    res.send(buffer);
  }
}

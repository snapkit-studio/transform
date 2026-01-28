import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import { addBreadcrumb, captureException } from '@sentry/nestjs';
import pino, { Logger } from 'pino';

export interface LogMetadata {
  context?: string;
  [key: string]: any;
}

export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export interface PerformanceTimer {
  end: (metadata?: Record<string, any>) => Record<string, any>;
}

@Injectable()
export class LoggerService implements NestLoggerService {
  private readonly logger: Logger;

  constructor() {
    this.logger = pino({
      level: process.env.LOG_LEVEL || 'info',

      // 🎯 서비스 정보 (모든 로그에 자동 포함)
      base: {
        service: 'asset-transform',
        env: process.env.ENVIRONMENT || 'development',
      },

      // 🔒 민감 정보 자동 제거
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers["x-api-key"]',
          'awsAccessKeyId',
          'awsSecretAccessKey',
          's3.credentials',
          'metadata.token',
          '*.password',
          '*.token',
          '*.apiKey',
        ],
        censor: '[REDACTED]',
      },

      // 🔥 객체 자동 직렬화
      serializers: {
        err: pino.stdSerializers.err,
        req: (req: {
          id?: string;
          method?: string;
          url?: string;
          query?: Record<string, any>;
          headers?: Record<string, string | string[] | undefined>;
        }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
          query: req.query,
          headers: {
            'user-agent': req.headers?.['user-agent'],
            'x-forwarded-for': req.headers?.['x-forwarded-for'],
          },
        }),
        res: pino.stdSerializers.res,
      },

      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
          singleLine: false,
        },
      },

      formatters: {
        level: (label) => {
          return { level: label };
        },
        // 🎯 자동 포맷팅
        log: (object: Record<string, any>) => {
          const formatted = { ...object };
          // duration을 ms 형식으로 자동 변환
          if (
            formatted.duration !== undefined &&
            typeof formatted.duration === 'number'
          ) {
            formatted.durationMs = formatted.duration;
            formatted.duration = `${formatted.duration}ms`;
          }
          // size를 MB 형식으로 자동 변환
          if (
            formatted.size !== undefined &&
            typeof formatted.size === 'number'
          ) {
            formatted.sizeBytes = formatted.size;
            formatted.size = `${(formatted.size / 1024 / 1024).toFixed(2)}MB`;
          }
          return formatted;
        },
      },
    });
  }

  /**
   * 🎯 요청별 child logger 생성
   * 요청 추적에 매우 유용
   *
   * @param requestId - 요청 ID
   * @param metadata - 추가 메타데이터 (organizationId 등)
   * @returns Child logger
   *
   * @example
   * const reqLogger = logger.forRequest(req.id, { organizationId: 'org-123' });
   * reqLogger.info({ imageKey: 'test.jpg' }, 'Processing image');
   */
  forRequest(requestId: string, metadata?: Record<string, any>): Logger {
    return this.logger.child({
      requestId,
      ...metadata,
    });
  }

  /**
   * 🎯 컴포넌트별 child logger 생성
   * 컴포넌트별 로그 필터링에 유용
   *
   * @param component - 컴포넌트 이름
   * @returns Child logger
   *
   * @example
   * const imageLogger = logger.forComponent('ImageService');
   * imageLogger.info('Image processing started');
   */
  forComponent(component: string): Logger {
    return this.logger.child({ component });
  }

  /**
   * 🎯 이미지 처리별 child logger 생성
   * 이미지 변환 추적에 최적화
   *
   * @param imageKey - 이미지 키
   * @param transform - 변환 타입 (optional)
   * @returns Child logger
   *
   * @example
   * const imgLogger = logger.forImageProcessing('org/image.jpg', 'resize');
   * imgLogger.info({ width: 800 }, 'Resizing image');
   */
  forImageProcessing(imageKey: string, transform?: string): Logger {
    return this.logger.child({
      imageKey,
      ...(transform && { transform }),
      component: 'ImageProcessing',
    });
  }

  /**
   * 🎯 성능 측정 타이머 시작
   * 자동으로 duration 계산
   *
   * @returns Timer 객체
   *
   * @example
   * const timer = logger.startTimer();
   * await processImage();
   * logger.info(timer.end({ imageKey }), 'Image processed');
   */
  startTimer(): PerformanceTimer {
    const start = Date.now();
    return {
      end: (metadata?: Record<string, any>) => {
        const duration = Date.now() - start;
        return { ...metadata, duration };
      },
    };
  }

  /**
   * 🎯 런타임에 로그 레벨 변경
   * 디버깅 시 유용
   *
   * @param level - 새로운 로그 레벨
   *
   * @example
   * logger.setLevel('debug'); // 일시적으로 debug 로그 활성화
   */
  setLevel(level: LogLevel): void {
    this.logger.level = level;
  }

  /**
   * 현재 로그 레벨 확인
   *
   * @returns 현재 로그 레벨
   */
  getLevel(): string {
    return this.logger.level;
  }

  /**
   * 특정 레벨 활성화 여부 확인
   *
   * @param level - 확인할 로그 레벨
   * @returns 활성화 여부
   */
  isLevelEnabled(level: string): boolean {
    return this.logger.isLevelEnabled(level);
  }

  log(message: string, metadata?: LogMetadata) {
    this.logger.info(metadata || {}, message);

    // Sentry Breadcrumb 추가
    addBreadcrumb({
      category: metadata?.context || 'app',
      message,
      level: 'info',
      data: metadata,
    });
  }

  error(message: string, metadata?: LogMetadata) {
    this.logger.error(metadata || {}, message);

    // Sentry Breadcrumb 추가
    addBreadcrumb({
      category: metadata?.context || 'app',
      message,
      level: 'error',
      data: metadata,
    });
  }

  warn(message: string, metadata?: LogMetadata) {
    this.logger.warn(metadata || {}, message);

    // Sentry Breadcrumb 추가
    addBreadcrumb({
      category: metadata?.context || 'app',
      message,
      level: 'warning',
      data: metadata,
    });
  }

  debug(message: string, metadata?: LogMetadata) {
    this.logger.debug(metadata || {}, message);

    // Sentry Breadcrumb 추가 (debug는 선택적)
    addBreadcrumb({
      category: metadata?.context || 'app',
      message,
      level: 'debug',
      data: metadata,
    });
  }

  verbose(message: string, metadata?: LogMetadata) {
    this.logger.trace(metadata || {}, message);
  }

  /**
   * 성능 측정을 위한 헬퍼 메서드
   */
  logPerformance(
    context: string,
    operation: string,
    duration: number,
    additionalMetadata?: Record<string, any>,
  ) {
    this.log(`${operation} 완료`, {
      context,
      performance: {
        operation,
        duration: `${duration}ms`,
      },
      ...additionalMetadata,
    });
  }

  /**
   * 에러 로깅을 위한 헬퍼 메서드
   */
  logError(
    context: string,
    message: string,
    error: Error,
    additionalMetadata?: Record<string, any>,
  ) {
    this.error(message, {
      context,
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name,
      },
      ...additionalMetadata,
    });

    // Sentry에 에러 캡처
    captureException(error, {
      contexts: {
        metadata: {
          context,
          message,
          ...additionalMetadata,
        },
      },
      tags: {
        context,
      },
    });
  }
}

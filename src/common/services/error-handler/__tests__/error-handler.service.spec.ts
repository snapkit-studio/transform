import { ErrorHandlerService } from '../error-handler.service';
import * as Sentry from '@sentry/nestjs';

// Sentry Mock
vi.mock('@sentry/nestjs', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

describe('ErrorHandlerService', () => {
  let service: ErrorHandlerService;
  let mockRes: any;

  // LoggerService Mock - 전역으로 선언
  const mockLogger = {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    verbose: vi.fn(),
  };

  beforeEach(() => {
    // ErrorHandlerService를 직접 생성하여 mock 의존성 주입
    service = new ErrorHandlerService(mockLogger as any);

    // FastifyReply Mock
    mockRes = {
      status: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
      header: vi.fn().mockReturnThis(),
    };
  });

  afterEach(() => {
    // Sentry Mock 초기화
    vi.clearAllMocks();
  });

  describe('isS3NotFoundError', () => {
    it('NoSuchKey 에러를 감지해야 함', () => {
      // Given: S3 NoSuchKey 에러
      const error = new Error('NoSuchKey');
      error.name = 'NoSuchKey';

      // When
      const result = service.isS3NotFoundError(error);

      // Then
      expect(result).toBe(true);
    });

    it('AWS SDK v3 메타데이터 404 에러를 감지해야 함', () => {
      // Given: AWS SDK v3 스타일 404 에러
      const error = {
        name: 'NotFound',
        message: 'Not found',
        $metadata: { httpStatusCode: 404 },
      };

      // When
      const result = service.isS3NotFoundError(error);

      // Then
      expect(result).toBe(true);
    });

    it('일반 에러는 S3 NotFound가 아니어야 함', () => {
      // Given: 일반 에러
      const error = new Error('General error');

      // When
      const result = service.isS3NotFoundError(error);

      // Then
      expect(result).toBe(false);
    });

    it('non-Error 객체도 올바르게 처리해야 함', () => {
      // Given: Error 인스턴스가 아닌 객체
      const error = { message: 'Something went wrong' };

      // When
      const result = service.isS3NotFoundError(error);

      // Then
      expect(result).toBe(false);
    });
  });

  describe('isTimeoutError', () => {
    it('"timeout" 메시지를 포함한 에러를 감지해야 함', () => {
      // Given
      const error = new Error('Request timeout occurred');

      // When
      const result = service.isTimeoutError(error);

      // Then
      expect(result).toBe(true);
    });

    it('"timed out" 메시지를 포함한 에러를 감지해야 함', () => {
      // Given
      const error = new Error('Connection timed out');

      // When
      const result = service.isTimeoutError(error);

      // Then
      expect(result).toBe(true);
    });

    it('일반 에러는 타임아웃이 아니어야 함', () => {
      // Given
      const error = new Error('Connection refused');

      // When
      const result = service.isTimeoutError(error);

      // Then
      expect(result).toBe(false);
    });

    it('non-Error 객체는 타임아웃이 아니어야 함', () => {
      // Given
      const error = { timeout: true };

      // When
      const result = service.isTimeoutError(error);

      // Then
      expect(result).toBe(false);
    });
  });

  describe('captureException', () => {
    it('Sentry에 에러를 보고해야 함', () => {
      // Given
      const error = new Error('Test error');
      const context = {
        component: 'test-service',
        errorType: 'test-error',
        tags: {
          format: 'jpeg',
        },
        extra: {
          imageKey: 'test-key',
        },
      };

      // When
      service.captureException(error, context);

      // Then
      expect(Sentry.captureException).toHaveBeenCalledWith(error, {
        tags: {
          component: 'test-service',
          error_type: 'test-error',
          format: 'jpeg',
        },
        contexts: {
          extra: {
            imageKey: 'test-key',
          },
        },
      });
    });

    it('S3 NotFound 에러는 Sentry에 보고하지 않아야 함', () => {
      // Given: S3 NoSuchKey 에러
      const error = new Error('NoSuchKey');
      error.name = 'NoSuchKey';
      const context = {
        component: 'image-service',
        errorType: 'request-error',
      };

      // When
      service.captureException(error, context);

      // Then: Sentry 호출되지 않음
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    it('타임아웃 에러는 적절한 태그와 함께 보고해야 함', () => {
      // Given
      const error = new Error('Request timeout');
      const context = {
        component: 'image-service',
        errorType: 'transform-error',
        tags: {
          format: 'webp',
        },
        extra: {
          duration: 35000,
        },
      };

      // When
      service.captureException(error, context);

      // Then
      expect(Sentry.captureException).toHaveBeenCalledWith(
        error,
        expect.objectContaining({
          tags: expect.objectContaining({
            component: 'image-service',
            error_type: 'transform-error',
            is_timeout: 'true',
          }),
        }),
      );
    });
  });

  describe('capturePerformanceWarning', () => {
    it('장시간 처리에 대한 경고를 Sentry에 보고해야 함', () => {
      // Given
      const context = {
        component: 'image-service',
        totalDuration: 35000,
        fetchDuration: 5000,
        transformDuration: 30000,
        resourceKey: 'test-image.jpg',
        format: 'webp',
        resourceSize: 5242880, // 5MB
      };

      // When
      service.capturePerformanceWarning(context);

      // Then: logger.warn이 호출되었는지 확인
      expect(mockLogger.warn).toHaveBeenCalledWith(
        '⚠️  장시간 처리 감지 (504 위험)',
        expect.objectContaining({
          context: 'ErrorHandlerService',
          totalDuration: '35000ms',
        }),
      );

      // Then
      expect(Sentry.captureMessage).toHaveBeenCalledWith(
        '리소스 처리 시간 초과 경고',
        {
          level: 'warning',
          tags: {
            component: 'image-service',
            performance: 'slow-processing',
            format: 'webp',
          },
          extra: {
            totalDuration: 35000,
            fetchDuration: 5000,
            transformDuration: 30000,
            resourceKey: 'test-image.jpg',
            resourceSize: 5242880,
          },
        },
      );
    });
  });

  describe('sendErrorResponse', () => {
    it('S3 NotFound 에러에 대해 404 응답을 전송해야 함', () => {
      // Given
      const error = new Error('NoSuchKey');
      error.name = 'NoSuchKey';
      const resourceType = 'Image';

      // When
      service.sendErrorResponse(mockRes, error, resourceType);

      // Then
      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.send).toHaveBeenCalledWith('Image not found');
    });

    it('일반 에러에 대해 500 응답을 전송해야 함', () => {
      // Given
      const error = new Error('Something went wrong');
      const resourceType = 'Video';

      // When
      service.sendErrorResponse(mockRes, error, resourceType);

      // Then
      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.send).toHaveBeenCalledWith('Internal server error');
    });

    it('리소스 타입을 소문자로 변환하여 메시지에 사용해야 함', () => {
      // Given
      const error = new Error('NoSuchKey');
      error.name = 'NoSuchKey';
      const resourceType = 'AUDIO';

      // When
      service.sendErrorResponse(mockRes, error, resourceType);

      // Then
      expect(mockRes.send).toHaveBeenCalledWith('Audio not found');
    });
  });

  describe('sendFallbackResponse', () => {
    it('fallback 응답에 적절한 헤더를 설정해야 함', () => {
      // Given
      const buffer = Buffer.from('test data');

      // When
      service.sendFallbackResponse(mockRes, buffer);

      // Then
      expect(mockRes.header).toHaveBeenCalledWith(
        'x-transform-transform-failed',
        'true',
      );
      expect(mockRes.header).toHaveBeenCalledWith(
        'X-Transform-Reason',
        'transform-failed',
      );
      expect(mockRes.send).toHaveBeenCalledWith(buffer);
    });

    it('커스텀 실패 사유와 함께 fallback 응답을 보내야 함', () => {
      // Given
      const buffer = Buffer.from('test data');
      const reason = 'timeout';

      // When
      service.sendFallbackResponse(mockRes, buffer, reason);

      // Then
      expect(mockRes.header).toHaveBeenCalledWith(
        'x-transform-transform-failed',
        'true',
      );
      expect(mockRes.header).toHaveBeenCalledWith('X-Transform-Reason', reason);
      expect(mockRes.send).toHaveBeenCalledWith(buffer);
    });
  });
});

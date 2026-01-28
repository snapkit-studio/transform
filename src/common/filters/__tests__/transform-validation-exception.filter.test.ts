import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TransformValidationExceptionFilter } from '../transform-validation-exception.filter';
import {
  TransformValidationException,
  TransformErrorCode,
} from '@/common/exceptions/transform-validation.exception';
import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';

describe('TransformValidationExceptionFilter', () => {
  let filter: TransformValidationExceptionFilter;
  let mockResponse: Partial<FastifyReply>;
  let mockRequest: Partial<FastifyRequest>;
  let mockArgumentsHost: ArgumentsHost;

  beforeEach(() => {
    filter = new TransformValidationExceptionFilter();

    // FastifyReply 모킹
    mockResponse = {
      status: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    };

    // FastifyRequest 모킹
    mockRequest = {
      url: '/cdn/image/test.jpg?transform=w:5000',
    };

    // ArgumentsHost 모킹
    mockArgumentsHost = {
      switchToHttp: vi.fn().mockReturnValue({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
      getArgByIndex: vi.fn(),
      getArgs: vi.fn(),
      getType: vi.fn(),
      switchToRpc: vi.fn(),
      switchToWs: vi.fn(),
    } as any;
  });

  describe('catch', () => {
    it('INVALID_PARAMETER_TYPE 에러를 올바른 형식으로 변환해야 함', () => {
      const exception = new TransformValidationException(
        TransformErrorCode.INVALID_PARAMETER_TYPE,
        {
          parameter: 'width',
          value: 'abc',
          suggestion: '올바른 숫자 값을 입력하세요',
          docsUrl: 'https://docs.example.com/transform/image#width',
        },
        '잘못된 파라미터 타입: width는 올바른 숫자여야 합니다',
      );

      filter.catch(exception, mockArgumentsHost);

      // status 메서드가 BAD_REQUEST로 호출되었는지 확인
      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);

      // send 메서드가 올바른 에러 응답 형식으로 호출되었는지 확인
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          error: TransformErrorCode.INVALID_PARAMETER_TYPE,
          message: '잘못된 파라미터 타입: width는 올바른 숫자여야 합니다',
          details: expect.objectContaining({
            parameter: 'width',
            value: 'abc',
            suggestion: '올바른 숫자 값을 입력하세요',
            docsUrl: 'https://docs.example.com/transform/image#width',
          }),
          timestamp: expect.any(String),
          path: '/cdn/image/test.jpg?transform=w:5000',
        }),
      );
    });

    it('PARAMETER_OUT_OF_RANGE 에러를 올바른 형식으로 변환해야 함', () => {
      const exception = new TransformValidationException(
        TransformErrorCode.PARAMETER_OUT_OF_RANGE,
        {
          parameter: 'width',
          value: 5000,
          allowedRange: { min: 1, max: 4096 },
          suggestion: 'width 값은 1~4096 사이여야 합니다',
          docsUrl: 'https://docs.example.com/transform/image#width',
        },
        '범위 초과: width 값은 1~4096 사이여야 합니다',
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          error: TransformErrorCode.PARAMETER_OUT_OF_RANGE,
          message: '범위 초과: width 값은 1~4096 사이여야 합니다',
          details: expect.objectContaining({
            parameter: 'width',
            value: 5000,
            allowedRange: { min: 1, max: 4096 },
            suggestion: 'width 값은 1~4096 사이여야 합니다',
          }),
        }),
      );
    });

    it('INVALID_ENUM_VALUE 에러를 올바른 형식으로 변환해야 함', () => {
      const exception = new TransformValidationException(
        TransformErrorCode.INVALID_ENUM_VALUE,
        {
          parameter: 'format',
          value: 'bmp',
          allowedValues: ['jpeg', 'jpg', 'png', 'webp', 'avif', 'auto'],
          suggestion:
            '지원되는 포맷: jpeg, jpg, png, webp, avif, auto 중 하나를 선택하세요',
          docsUrl: 'https://docs.example.com/transform/image#format',
        },
        '잘못된 enum 값: format은 허용된 값 중 하나여야 합니다',
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          error: TransformErrorCode.INVALID_ENUM_VALUE,
          details: expect.objectContaining({
            parameter: 'format',
            value: 'bmp',
            allowedValues: ['jpeg', 'jpg', 'png', 'webp', 'avif', 'auto'],
          }),
        }),
      );
    });

    it('INVALID_FORMAT 에러를 올바른 형식으로 변환해야 함', () => {
      const exception = new TransformValidationException(
        TransformErrorCode.INVALID_FORMAT,
        {
          parameter: 'backgroundColor',
          value: 'invalid-color',
          suggestion: '16진수 색상 코드 형식으로 입력하세요 (예: #FFFFFF)',
          docsUrl: 'https://docs.example.com/transform/image#backgroundcolor',
        },
        '잘못된 형식: backgroundColor는 올바른 형식이어야 합니다',
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          error: TransformErrorCode.INVALID_FORMAT,
          details: expect.objectContaining({
            parameter: 'backgroundColor',
            value: 'invalid-color',
            suggestion: '16진수 색상 코드 형식으로 입력하세요 (예: #FFFFFF)',
          }),
        }),
      );
    });

    it('PARAMETER_CONFLICT 에러를 올바른 형식으로 변환해야 함', () => {
      const exception = new TransformValidationException(
        TransformErrorCode.PARAMETER_CONFLICT,
        {
          parameter: 'width',
          value: '800',
          suggestion: 'width와 height는 동시에 사용할 수 없습니다',
          docsUrl: 'https://docs.example.com/transform/image',
        },
        '파라미터 충돌: 서로 호환되지 않는 파라미터가 함께 사용되었습니다',
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          error: TransformErrorCode.PARAMETER_CONFLICT,
          details: expect.objectContaining({
            parameter: 'width',
            suggestion: 'width와 height는 동시에 사용할 수 없습니다',
          }),
        }),
      );
    });

    it('timestamp가 ISO 8601 형식이어야 함', () => {
      const exception = new TransformValidationException(
        TransformErrorCode.INVALID_PARAMETER_TYPE,
        {
          parameter: 'test',
          value: 'invalid',
        },
        'Test error',
      );

      filter.catch(exception, mockArgumentsHost);

      const sendCall = (mockResponse.send as any).mock.calls[0][0];
      const timestamp = sendCall.timestamp;

      // ISO 8601 형식 검증 (YYYY-MM-DDTHH:mm:ss.sssZ)
      expect(timestamp).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
      );
    });

    it('요청 경로가 에러 응답에 포함되어야 함', () => {
      const exception = new TransformValidationException(
        TransformErrorCode.INVALID_PARAMETER_TYPE,
        {
          parameter: 'test',
          value: 'invalid',
        },
        'Test error',
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          path: '/cdn/image/test.jpg?transform=w:5000',
        }),
      );
    });
  });
});

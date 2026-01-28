import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';
import { ResourceType } from '@/common/types/cdn.types';
import {
  isTransformableInCurrentEnv,
  getOriginalReturnReason,
} from '@/common/utils/environment.util';
import {
  getExtensionFromContentType,
  extractFilenameFromKey,
  buildContentDisposition,
} from '@/common/utils/content-disposition.util';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { DocumentService } from './document.service';
import { DocumentTransformParser } from './libs/parsers/document-transform-parser';
import {
  DocumentTransformQuery,
  hasDocumentTransform,
} from './types/document-transform.types';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { S3Service } from '@/infrastructure/aws/s3.service';

/**
 * Document Controller
 * 문서 파일 처리 엔드포인트
 *
 * - PDF 페이지: ?page=1
 * - PDF → 이미지: ?toImage=png
 * - DPI: ?dpi=300
 * - 썸네일: ?thumbnail=200
 * - 페이지 범위: ?pageRange=1-5
 */
@Controller('cdn/v1/:storageType/document')
export class DocumentController {
  private readonly logger = new Logger(DocumentController.name);

  constructor(
    private readonly documentService: DocumentService,
    private readonly parser: DocumentTransformParser,
    private readonly errorHandler: ErrorHandlerService,
    private readonly perfMonitor: PerformanceMonitorService,
    private readonly s3Service: S3Service,
  ) {}

  @Get('*')
  @ApiOperation({ summary: '문서 파일 처리' })
  @ApiResponse({ status: 200, description: '문서 파일 반환' })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'PDF 페이지 번호 (1부터 시작)',
  })
  @ApiQuery({
    name: 'toImage',
    required: false,
    description: 'PDF를 이미지로 변환 (png, jpg)',
  })
  @ApiQuery({ name: 'dpi', required: false, description: 'DPI (72-600)' })
  @ApiQuery({
    name: 'thumbnail',
    required: false,
    description: '썸네일 너비 (px)',
  })
  @ApiQuery({
    name: 'pageRange',
    required: false,
    description: '페이지 범위 (예: 1-5)',
  })
  async processDocument(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query() query: DocumentTransformQuery,
    @Res() res: FastifyReply,
  ) {
    const { storageType, filePath } = cdnParams;

    // 변환 파라미터 파싱 (모든 응답에서 disposition 사용)
    const transformParams = this.parser.parse(query);
    const hasTransform = hasDocumentTransform(transformParams);

    // 환경별 변환 가능 여부 체크
    if (!isTransformableInCurrentEnv(ResourceType.DOCUMENT)) {
      this.logger.log('프로덕션 환경: 원본 문서 반환', {
        context: 'DocumentController',
        filePath,
        reason: getOriginalReturnReason(),
      });

      try {
        const originalDocument = await this.documentService.getOriginalDocument(
          storageType,
          filePath,
        );

        if (!originalDocument) {
          res.status(404).send('Document not found');
          return;
        }

        // Content-Disposition 헤더 설정
        const extension = getExtensionFromContentType(
          originalDocument.contentType,
        );
        const filename = extractFilenameFromKey(filePath, extension);
        const contentDisposition = buildContentDisposition(
          filename,
          transformParams.disposition,
        );
        res.header('Content-Disposition', contentDisposition);

        // 원본 반환 헤더 추가
        res.header('X-Transform-Original', 'true');
        res.header('X-Transform-Reason', getOriginalReturnReason());
        res.header('Content-Type', originalDocument.contentType);
        res.header('Cache-Control', 'public, max-age=31536000, immutable');

        res.send(originalDocument.buffer);
        return;
      } catch (error) {
        this.errorHandler.sendErrorResponse(res, error, 'Document');
        return;
      }
    }

    const timer = this.perfMonitor.startTimer();

    // S3 키 생성
    const s3Key = buildS3Key(storageType, filePath);

    // 파일 크기 사전 확인 (HeadObject로 메타데이터 조회)
    let fileSize = 0;
    try {
      const credentials = this.s3Service.getDefaultCredentials();
      const metadata = await this.s3Service.getObjectMetadata(
        credentials,
        s3Key,
      );
      fileSize = metadata.ContentLength || 0;

      this.logger.log('파일 크기 확인 완료', {
        context: 'DocumentController.processDocument',
        s3Key,
        fileSize: `${(fileSize / 1024 / 1024).toFixed(2)}MB`,
      });
    } catch (error) {
      this.logger.warn('파일 크기 확인 실패, 기본 처리로 진행', {
        context: 'DocumentController.processDocument',
        error: error instanceof Error ? error.message : String(error),
      });
    }

    // 크기별 처리 전략 결정
    const STREAMING_THRESHOLD = 30 * 1024 * 1024; // 30MB

    // 대용량 파일(30MB+) + 변환 없음 → 스트리밍 방식
    if (fileSize > STREAMING_THRESHOLD && !hasTransform) {
      this.logger.log('대용량 파일 감지, 스트리밍 방식으로 처리', {
        context: 'DocumentController.processDocument',
        filePath,
        fileSize: `${(fileSize / 1024 / 1024).toFixed(2)}MB`,
        hasTransform,
      });

      try {
        const { stream, contentType, contentLength } =
          await this.documentService.getOriginalDocumentStream(
            storageType,
            filePath,
          );

        const duration = timer.getDuration();

        this.logger.log('스트리밍 응답 전송 시작', {
          context: 'DocumentController.processDocument',
          contentType,
          contentLength: contentLength
            ? `${(contentLength / 1024 / 1024).toFixed(2)}MB`
            : 'unknown',
          duration: `${duration}ms`,
        });

        // Content-Disposition 헤더 설정
        const extension = getExtensionFromContentType(contentType);
        const filename = extractFilenameFromKey(filePath, extension);
        const contentDisposition = buildContentDisposition(
          filename,
          transformParams.disposition,
        );
        res.header('Content-Disposition', contentDisposition);

        // 응답 헤더 설정
        res.header('Content-Type', contentType);
        res.header('Cache-Control', 'public, max-age=31536000, immutable');
        res.header('X-Transform-Strategy', 'streaming');
        res.header('X-Transform-Reason', 'large-file');

        if (contentLength) {
          res.header('Content-Length', contentLength.toString());
        }

        // 스트림 직접 전송 (메모리 사용 최소화)
        res.send(stream);
        return;
      } catch (error) {
        this.logger.error('스트리밍 방식 처리 실패', {
          context: 'DocumentController.processDocument',
          error: error instanceof Error ? error.message : String(error),
        });
        this.errorHandler.sendErrorResponse(res, error, 'Document');
        return;
      }
    }

    // 소형 파일 또는 변환 필요 → 기존 버퍼링 방식
    this.logger.log('버퍼링 방식으로 처리 (변환 지원)', {
      context: 'DocumentController.processDocument',
      filePath,
      fileSize: `${(fileSize / 1024 / 1024).toFixed(2)}MB`,
      hasTransform,
    });

    try {
      if (!filePath) {
        res.status(400).send('Invalid request: missing filePath');
        return;
      }

      // 원본 문서 가져오기
      const fetchTimer = this.perfMonitor.startTimer();
      const originalDocument = await this.documentService.getOriginalDocument(
        storageType,
        filePath,
      );
      const fetchDuration = fetchTimer.getDuration();

      if (!originalDocument) {
        res.status(404).send('Document not found');
        return;
      }

      // 문서 변환 처리
      const transformTimer = this.perfMonitor.startTimer();
      const document = await this.documentService.transformDocument(
        originalDocument.buffer,
        transformParams,
      );
      const transformDuration = transformTimer.getDuration();

      // 성능 메트릭 로깅
      const metrics = this.perfMonitor.getPerformanceMetrics(
        timer,
        fetchDuration,
        transformDuration,
        filePath,
        document.buffer.length,
      );
      this.perfMonitor.logPerformanceMetrics(metrics);

      // Content-Disposition 헤더 설정
      const extension = getExtensionFromContentType(document.contentType);
      const filename = extractFilenameFromKey(filePath, extension);
      const contentDisposition = buildContentDisposition(
        filename,
        transformParams.disposition,
      );
      res.header('Content-Disposition', contentDisposition);

      res.header('Cache-Control', 'public, max-age=2592000, immutable');
      res.header('Content-Type', document.contentType);
      res.header('Content-Length', document.buffer.length.toString());

      res.send(document.buffer);
    } catch (error) {
      // 타임아웃 에러 체크
      if (this.errorHandler.isTimeoutError(error)) {
        this.logger.warn('타임아웃 발생, 원본 문서 반환', {
          context: 'DocumentController',
          error: error instanceof Error ? error.message : String(error),
          totalDuration: timer.getDuration(),
        });

        // Sentry에 warning 수준으로 보고
        this.errorHandler.captureException(error, {
          component: 'document-service',
          errorType: 'timeout-fallback',
          tags: {
            fallback_reason: 'timeout',
            resource_type: 'document',
          },
          extra: {
            uri: request.url,
            totalDuration: timer.getDuration(),
          },
        });

        try {
          // 원본 문서 가져오기 (타임아웃 더 길게)
          const { filePath } = cdnParams;
          const document = await this.documentService.getOriginalDocument(
            storageType,
            filePath,
          );

          if (!document) {
            res.status(404).send('Document not found');
            return;
          }

          // Content-Disposition 헤더 설정
          const extension = getExtensionFromContentType(document.contentType);
          const filename = extractFilenameFromKey(filePath, extension);
          const contentDisposition = buildContentDisposition(
            filename,
            transformParams.disposition,
          );
          res.header('Content-Disposition', contentDisposition);

          // 원본 반환 헤더 추가
          res.header('X-Transform-Original', 'true');
          res.header('X-Transform-Reason', 'timeout');
          res.header('Content-Type', document.contentType);
          res.header('Cache-Control', 'public, max-age=31536000, immutable');
          res.send(document.buffer);
          return;
        } catch (fallbackError) {
          // Fallback도 실패한 경우 에러 응답
          this.logger.error('Fallback 원본 문서 가져오기 실패', {
            context: 'DocumentController',
            error:
              fallbackError instanceof Error
                ? fallbackError
                : new Error(String(fallbackError)),
          });
          this.errorHandler.sendErrorResponse(res, fallbackError, 'Document');
          return;
        }
      }

      // Sentry에 에러 보고
      this.errorHandler.captureException(error, {
        component: 'document-service',
        errorType: 'request-error',
        extra: {
          uri: request.url,
          totalDuration: timer.getDuration(),
        },
      });

      // HTTP 에러 응답 전송
      this.errorHandler.sendErrorResponse(res, error, 'Document');
    }
  }
}

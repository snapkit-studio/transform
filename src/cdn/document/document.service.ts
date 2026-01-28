import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import {
  DocumentTransformParams,
  hasDocumentTransform,
} from './types/document-transform.types';
import {
  extractPDFPage,
  convertPDFToImage,
  generatePDFThumbnail,
  extractPDFPageRange,
} from '@/common/utils/pdf.util';
import { buildS3Key } from '@/common/utils/s3-key.util';

/**
 * Document Service
 * 문서 파일 처리 서비스
 *
 * Stage 3: PDF 처리 완료
 * - ✅ PDF 페이지 추출 (pdf-lib)
 * - ✅ PDF → 이미지 변환 (pdf-to-img + Sharp)
 * - ✅ 썸네일 생성 (Sharp)
 * - ✅ 페이지 범위 추출
 */
@Injectable()
export class DocumentService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * 원본 문서 파일 가져오기 (멀티테넌트 지원)
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param filePath 파일 경로 (organizationId 포함)
   */
  async getOriginalDocument(
    storageType: string,
    filePath: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      const docObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );
      if (!docObject.Body) throw new Error(`문서를 찾을 수 없습니다: ${s3Key}`);

      let docBuffer: Buffer;
      if (docObject.Body instanceof Buffer) {
        docBuffer = docObject.Body;
      } else {
        const chunks: Buffer[] = [];
        for await (const chunk of docObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        docBuffer = Buffer.concat(chunks);
      }

      let contentType = docObject.ContentType;
      if (!contentType) {
        const extension = filePath.split('.').pop()?.toLowerCase();
        contentType = this.getContentTypeFromExtension(extension || 'pdf');
      }

      this.logger.log('원본 문서 로드 완료', {
        context: 'DocumentService.getOriginalDocument',
        storageType,
        filePath,
        size: `${(docBuffer.length / 1024).toFixed(2)}KB`,
      });

      return { buffer: docBuffer, contentType };
    } catch (error) {
      this.logger.logError(
        'DocumentService.getOriginalDocument',
        '문서 로드 실패',
        error as Error,
        { storageType, filePath },
      );
      return null;
    }
  }

  /**
   * 스트리밍 방식으로 원본 문서 가져오기 (메모리 효율적)
   * - 대용량 파일(30MB+)에 사용
   * - S3 Stream을 그대로 반환하여 메모리 사용 최소화
   *
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param filePath 파일 경로
   * @returns Stream과 메타데이터
   */
  async getOriginalDocumentStream(
    storageType: string,
    filePath: string,
  ): Promise<{
    stream: ReadableStream;
    contentType: string;
    contentLength?: number;
  }> {
    const startTime = Date.now();

    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      this.logger.log(`S3에서 문서 스트리밍 시작: ${s3Key}`, {
        context: 'DocumentService.getOriginalDocumentStream',
      });

      // S3에서 객체 가져오기 (Stream 그대로)
      const s3Object = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      if (!s3Object.Body) {
        throw new Error(`문서를 찾을 수 없습니다: ${s3Key}`);
      }

      const duration = Date.now() - startTime;

      this.logger.log(`S3 스트림 준비 완료`, {
        context: 'DocumentService.getOriginalDocumentStream',
        s3Key,
        contentType: s3Object.ContentType,
        contentLength: s3Object.ContentLength,
        duration: `${duration}ms`,
      });

      // ContentType이 없는 경우 파일 확장자로 추정
      let contentType = s3Object.ContentType || 'application/octet-stream';
      if (!s3Object.ContentType) {
        const extension = filePath.split('.').pop()?.toLowerCase();
        contentType = this.getContentTypeFromExtension(extension || 'pdf');
      }

      // Stream 그대로 반환 (Buffer 변환 없음!)
      return {
        stream: s3Object.Body as ReadableStream,
        contentType,
        contentLength: s3Object.ContentLength,
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      this.logger.logError(
        'DocumentService.getOriginalDocumentStream',
        'S3에서 문서 스트리밍 실패',
        error as Error,
        {
          storageType,
          filePath,
          duration: `${duration}ms`,
        },
      );

      throw error;
    }
  }

  /**
   * S3 Pre-signed URL 생성
   * 대용량 문서 파일을 위한 직접 다운로드 URL 생성
   *
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param key S3 객체 키
   * @param expiresIn - URL 유효 시간 (초 단위, 기본 3600초 = 1시간)
   * @returns Pre-signed URL
   */
  async generatePresignedUrl(
    storageType: string,
    key: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    this.logger.log(`Generating Pre-signed URL for large document: ${key}`, {
      storageType,
      key,
      expiresIn,
    });

    // 통합된 credential 가져오기
    const credentials = this.s3Service.getCredentialsForResource(storageType);

    // S3 키 생성
    const s3Key = buildS3Key(storageType, key);

    // S3Service를 통해 Pre-signed URL 생성 (동적 자격증명)
    const presignedUrl =
      await this.s3Service.generatePresignedUrlWithCredentials(
        credentials,
        s3Key,
        expiresIn,
      );

    return presignedUrl;
  }

  /**
   * 문서 변환 처리
   * @param originalBuffer 원본 문서 버퍼
   * @param transform 변환 파라미터
   */
  async transformDocument(
    originalBuffer: Buffer,
    transform: DocumentTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    try {
      // 변환 파라미터가 없으면 원본 반환
      if (!hasDocumentTransform(transform)) {
        return {
          buffer: originalBuffer,
          contentType: 'application/pdf',
        };
      }

      let resultBuffer = originalBuffer;
      let contentType = 'application/pdf';

      // 1. 썸네일 생성 (최우선)
      if (transform.thumbnail) {
        const thumbnailWidth =
          typeof transform.thumbnail === 'number' ? transform.thumbnail : 200; // 기본값
        resultBuffer = await generatePDFThumbnail(originalBuffer, {
          width: thumbnailWidth,
          pageNumber: transform.page,
        });
        contentType = 'image/png';

        this.logger.log('PDF 썸네일 생성 완료', {
          context: 'DocumentService.transformDocument',
          thumbnail: transform.thumbnail,
          size: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
        });

        return { buffer: resultBuffer, contentType };
      }

      // 2. PDF → 이미지 변환
      if (transform.toImage) {
        const imageFormat =
          transform.toImage === 'jpg' || transform.toImage === 'png'
            ? transform.toImage
            : 'png'; // 기본값
        resultBuffer = await convertPDFToImage(originalBuffer, {
          pageNumber: transform.page || 1,
          dpi: transform.dpi,
          format: imageFormat,
        });
        contentType = imageFormat === 'jpg' ? 'image/jpeg' : 'image/png';

        this.logger.log('PDF → 이미지 변환 완료', {
          context: 'DocumentService.transformDocument',
          format: transform.toImage,
          dpi: transform.dpi,
          size: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
        });

        return { buffer: resultBuffer, contentType };
      }

      // 3. 페이지 범위 추출
      if (transform.pageRange) {
        resultBuffer = await extractPDFPageRange(
          originalBuffer,
          transform.pageRange,
        );

        this.logger.log('PDF 페이지 범위 추출 완료', {
          context: 'DocumentService.transformDocument',
          pageRange: transform.pageRange,
          size: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
        });

        return { buffer: resultBuffer, contentType };
      }

      // 4. 단일 페이지 추출
      if (transform.page) {
        resultBuffer = await extractPDFPage(originalBuffer, {
          pageNumber: transform.page,
        });

        this.logger.log('PDF 페이지 추출 완료', {
          context: 'DocumentService.transformDocument',
          page: transform.page,
          size: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
        });

        return { buffer: resultBuffer, contentType };
      }

      // 변환 파라미터가 있지만 처리되지 않은 경우 원본 반환
      return { buffer: originalBuffer, contentType: 'application/pdf' };
    } catch (error) {
      this.logger.logError(
        'DocumentService.transformDocument',
        '문서 변환 실패',
        error as Error,
        { transform },
      );
      throw error;
    }
  }

  private getContentTypeFromExtension(extension: string): string {
    const mimeTypes: Record<string, string> = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      txt: 'text/plain',
      png: 'image/png',
      jpg: 'image/jpeg',
    };
    return mimeTypes[extension] || 'application/pdf';
  }
}

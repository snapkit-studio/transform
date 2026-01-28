import { Injectable } from '@nestjs/common';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import { buildS3Key } from '@/common/utils/s3-key.util';
import type { StreamingResponse } from '@/common/types/resource-processing.types';

/**
 * ResourceStreamingService
 * 모든 리소스 타입의 S3 스트리밍을 처리하는 공통 서비스
 */
@Injectable()
export class ResourceStreamingService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly logger: LoggerService,
  ) {}

  /**
   * S3에서 리소스를 스트리밍 방식으로 가져오기
   * 대용량 파일(임계값 초과)에 사용되며 메모리 효율적
   *
   * @param resourceType 리소스 타입 (예: 'audio', 'video')
   * @param storageType 스토리지 타입
   * @param filePath 파일 경로
   * @param getContentType contentType 결정 함수 (파일 확장자 → MIME type)
   * @returns Stream과 메타데이터
   */
  async getResourceStream(
    resourceType: string,
    storageType: string,
    filePath: string,
    getContentType: (extension: string) => string,
  ): Promise<StreamingResponse> {
    const startTime = Date.now();
    const context = `ResourceStreamingService.getResourceStream (${resourceType})`;

    try {
      // storageType에 따라 동적으로 자격증명 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      this.logger.log(`S3에서 ${resourceType} 스트리밍 시작: ${s3Key}`, {
        context,
      });

      // S3에서 객체 가져오기 (Stream 그대로)
      const s3Object = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      if (!s3Object.Body) {
        throw new Error(`${resourceType} 파일을 찾을 수 없습니다: ${s3Key}`);
      }

      const duration = Date.now() - startTime;

      this.logger.log(`S3 스트림 준비 완료`, {
        context,
        s3Key,
        contentType: s3Object.ContentType,
        contentLength: s3Object.ContentLength,
        duration: `${duration}ms`,
      });

      // ContentType이 없는 경우 파일 확장자로 추정
      let contentType = s3Object.ContentType || 'application/octet-stream';
      if (!s3Object.ContentType) {
        const extension = filePath.split('.').pop()?.toLowerCase() || '';
        contentType = getContentType(extension);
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
        context,
        `S3에서 ${resourceType} 스트리밍 실패`,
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
   * 대용량 파일을 위한 직접 다운로드 URL 생성
   *
   * @param storageType 스토리지 타입
   * @param filePath 파일 경로
   * @param expiresIn URL 유효 시간 (초 단위, 기본 3600초 = 1시간)
   * @returns Pre-signed URL
   */
  async generatePresignedUrl(
    storageType: string,
    filePath: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    // 통합된 credential 가져오기
    const credentials = this.s3Service.getCredentialsForResource(storageType);

    // S3 키 생성
    const s3Key = buildS3Key(storageType, filePath);

    // S3Service를 통해 Pre-signed URL 생성 (동적 자격증명)
    const presignedUrl =
      await this.s3Service.generatePresignedUrlWithCredentials(
        credentials,
        s3Key,
        expiresIn,
      );

    return presignedUrl;
  }
}

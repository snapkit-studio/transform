import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import { getResourceTypeFromMimeType } from '@/common/types/cdn.types';
import { resolveContentType } from '@/common/utils/content-type-resolver.util';
import { buildS3Key } from '@/common/utils/s3-key.util';

/**
 * Unknown Resource Type Service
 *
 * 확장자가 없거나 인식할 수 없는 파일의 resourceType을 결정합니다.
 * Middleware의 로직을 서비스 레이어로 분리하여 관심사를 명확히 합니다.
 *
 * 처리 흐름:
 * 1. S3에서 파일 다운로드
 * 2. Content-Type 분석 (3-step 우선순위)
 *    - Step 1: 파일 확장자
 *    - Step 2: S3 Content-Type metadata
 *    - Step 3: file-type magic number
 * 3. resourceType 반환
 */
@Injectable()
export class UnknownService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * S3에서 파일을 다운로드하여 resourceType을 감지합니다
   *
   * @param storageType - 스토리지 타입
   * @param filePath - 파일 경로
   * @returns resourceType ('image', 'video', 'audio', ...)
   */
  async detectResourceType(
    storageType: string,
    filePath: string,
  ): Promise<string> {
    this.logger.log('🔍 UnknownService: resourceType 감지 시작', {
      storageType,
      filePath,
    });

    // S3 자격증명 가져오기
    const credentials = this.s3Service.getCredentialsForResource(storageType);

    // S3 키 생성
    const s3Key = buildS3Key(storageType, filePath);

    this.logger.log('📥 S3 파일 다운로드 시작', {
      storageType,
      bucketName: credentials.bucketName,
      s3Key,
      filePath,
    });

    try {
      // S3에서 파일 다운로드 (동적 자격증명 사용)
      const s3Object = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      this.logger.log('✅ S3 파일 다운로드 완료', {
        s3Key,
        s3ContentType: s3Object.ContentType,
        contentLength: s3Object.ContentLength,
      });

      // Buffer 변환
      let buffer: Buffer | undefined;
      if (s3Object.Body) {
        if (Buffer.isBuffer(s3Object.Body)) {
          buffer = s3Object.Body;
        } else {
          // Stream을 Buffer로 변환
          const chunks: Buffer[] = [];
          for await (const chunk of s3Object.Body) {
            if (Buffer.isBuffer(chunk)) {
              chunks.push(chunk);
            } else {
              chunks.push(Buffer.from(chunk as string));
            }
          }
          buffer = Buffer.concat(chunks);
        }
      }

      this.logger.log('🔍 Content-Type 분석 시작 (3-step 우선순위)', {
        step1: 'filePath 확장자',
        step2: 'S3 ContentType metadata',
        step3: 'file-type magic number',
      });

      // resolveContentType 유틸리티로 3-step 우선순위 처리
      const { contentType, method } = await resolveContentType({
        filePath, // 1순위: 확장자
        s3ContentType: s3Object.ContentType, // 2순위: S3 metadata
        fileBuffer: buffer, // 3순위: magic number
      });

      this.logger.log('✅ Content-Type 분석 완료', {
        method,
        contentType,
        filePath,
      });

      // contentType → resourceType 변환
      const detectedType = getResourceTypeFromMimeType(contentType);

      if (detectedType) {
        this.logger.log('✅ resourceType 감지 성공', {
          method,
          contentType,
          resourceType: detectedType,
          filePath,
        });
        return detectedType as string;
      }

      // Fallback: 기본값 'image'
      this.logger.warn('⚠️  resourceType 결정 실패, fallback 적용', {
        filePath,
        contentType,
        method,
        fallback: 'image',
      });
      return 'image';
    } catch (error) {
      this.logger.error('❌ S3 파일 분석 실패', {
        storageType,
        filePath,
        bucketName: credentials.bucketName,
        s3Key,
        error: error instanceof Error ? error.message : String(error),
      });

      // 에러 시 기본값 'image' 반환
      return 'image';
    }
  }

  /**
   * 파일을 다운로드하고 resourceType과 함께 반환합니다
   *
   * ⚠️ 중요: 이 메서드는 S3 다운로드를 1회만 수행합니다
   *
   * 처리 흐름:
   * 1. S3에서 파일 다운로드 (1회)
   * 2. Content-Type 3단계 결정:
   *    - 1순위: 파일 확장자 검사
   *    - 2순위: S3 metadata Content-Type
   *    - 3순위: file-type 라이브러리 (Magic number 분석)
   * 3. resourceType, buffer, contentType을 모두 반환
   *
   * 반환된 buffer는 Controller에서 재사용되므로 중복 다운로드가 발생하지 않습니다.
   *
   * @param storageType - 스토리지 타입
   * @param filePath - 파일 경로
   * @returns { resourceType, buffer, contentType }
   */
  async getResourceWithType(
    storageType: string,
    filePath: string,
  ): Promise<{
    resourceType: string;
    buffer: Buffer;
    contentType: string;
  }> {
    this.logger.log('📦 UnknownService: 리소스와 타입 가져오기', {
      storageType,
      filePath,
    });

    // S3 자격증명 가져오기
    const credentials = this.s3Service.getCredentialsForResource(storageType);

    // S3 키 생성
    const s3Key = buildS3Key(storageType, filePath);

    /**
     * ⚠️ S3 파일 다운로드 (1회)
     * 이후 Controller에서 이 buffer를 재사용하므로 재다운로드 없음
     */
    const s3Object = await this.s3Service.getObjectWithCredentials(
      credentials,
      s3Key,
    );

    // Buffer 변환
    let buffer: Buffer;
    if (Buffer.isBuffer(s3Object.Body)) {
      buffer = s3Object.Body;
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of s3Object.Body) {
        if (Buffer.isBuffer(chunk)) {
          chunks.push(chunk);
        } else {
          chunks.push(Buffer.from(chunk as string));
        }
      }
      buffer = Buffer.concat(chunks);
    }

    /**
     * Content-Type 3단계 결정 전략
     * 1순위: 확장자 → 2순위: S3 metadata → 3순위: Magic number
     */
    const { contentType } = await resolveContentType({
      filePath,
      s3ContentType: s3Object.ContentType,
      fileBuffer: buffer,
    });

    // contentType → resourceType 변환 (image, video, audio, document, ...)
    const resourceType = getResourceTypeFromMimeType(contentType) || 'image';

    this.logger.log('✅ 리소스와 타입 가져오기 완료', {
      resourceType,
      contentType,
      bufferSize: buffer.length,
    });

    return {
      resourceType,
      buffer,
      contentType,
    };
  }
}

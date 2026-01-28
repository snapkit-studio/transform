import { PathResolverService } from '@/common/services/path-resolver';
import { resolveContentType } from '@/common/utils/content-type-resolver.util';
import { S3Service, type S3Credentials } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * CDN Base Service
 *
 * 모든 CDN 리소스 서비스의 기본 클래스입니다.
 * 공통 기능을 제공하여 코드 중복을 제거합니다.
 *
 * 주요 기능:
 * - S3에서 파일 다운로드
 * - Content-Type 자동 결정 (3단계 우선순위)
 * - 에러 처리 및 로깅
 */
@Injectable()
export class BaseCdnService {
  constructor(
    protected readonly s3Service: S3Service,
    protected readonly pathResolver: PathResolverService,
    protected readonly logger: LoggerService,
    protected readonly configService: ConfigService,
  ) {}

  /**
   * 동적 자격증명으로 S3에서 파일을 가져옵니다 (user-s3 전용)
   *
   * @param credentials - AWS 자격증명
   * @param s3Key - S3 객체 키
   * @param filePath - 파일 경로 (Content-Type 결정용)
   * @returns Buffer와 Content-Type
   */
  protected async fetchFileWithCredentials(
    credentials: S3Credentials,
    s3Key: string,
    filePath: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      this.logger.debug(`동적 자격증명으로 S3 파일 가져오기: ${s3Key}`, {
        s3Key,
        filePath,
        bucket: credentials.bucketName,
        region: credentials.region,
      });

      // S3에서 객체 가져오기 (동적 자격증명 사용)
      const s3Object = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      if (!s3Object.Body) {
        this.logger.warn(`S3 객체에 Body가 없음: ${s3Key}`);
        return null;
      }

      // Buffer 변환 (간단한 방식)
      let buffer: Buffer;
      if (Buffer.isBuffer(s3Object.Body)) {
        buffer = s3Object.Body;
      } else if (typeof s3Object.Body === 'string') {
        buffer = Buffer.from(s3Object.Body);
      } else {
        // Stream이나 기타 타입은 배열로 변환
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

      // Content-Type 결정 (3단계 우선순위)
      const { contentType, method } = await resolveContentType({
        filePath,
        s3ContentType: s3Object.ContentType,
        fileBuffer: buffer,
      });

      this.logger.debug(`Content-Type 결정 완료: ${contentType}`, {
        s3Key,
        method,
        contentType,
      });

      return {
        buffer,
        contentType,
      };
    } catch (error) {
      this.logger.error(`동적 자격증명 S3 파일 가져오기 실패: ${s3Key}`, {
        s3Key,
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * S3 Stream을 Buffer로 변환합니다
   *
   * @param s3Object - S3 GetObject 응답 (간소화된 객체)
   * @returns Buffer
   */
  private async streamToBuffer(s3Object: {
    Body: any;
    ContentType?: string;
    ContentLength?: number;
  }): Promise<Buffer> {
    if (Buffer.isBuffer(s3Object.Body)) {
      return s3Object.Body;
    }

    // Readable Stream을 Buffer로 변환
    const chunks: Buffer[] = [];
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const stream = s3Object.Body;

    for await (const chunk of stream) {
      if (Buffer.isBuffer(chunk)) {
        chunks.push(chunk);
      } else {
        chunks.push(Buffer.from(chunk as string));
      }
    }

    return Buffer.concat(chunks);
  }

  /**
   * S3 Pre-signed URL 생성
   *
   * 대용량 파일의 경우 asset-transform를 거치지 않고
   * S3에서 직접 다운로드할 수 있도록 임시 URL을 생성합니다.
   *
   * @param storageType - 스토리지 타입
   * @param filePath - 파일 경로
   * @param expiresIn - URL 유효 시간 (초 단위, 기본 3600초 = 1시간)
   * @returns Pre-signed URL
   */
  protected async generatePresignedUrl(
    storageType: string,
    filePath: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    // S3 키 생성
    const s3Key = this.pathResolver.buildS3KeyByStorageType(
      storageType,
      filePath,
    );

    this.logger.debug(
      `대용량 파일 리다이렉트: Pre-signed URL 생성 중 - ${s3Key}`,
      {
        storageType,
        filePath,
        s3Key,
        expiresIn,
      },
    );

    // S3 자격증명 가져오기
    const credentials = this.s3Service.getCredentialsForResource(storageType);

    // S3Service를 통해 Pre-signed URL 생성
    const presignedUrl =
      await this.s3Service.generatePresignedUrlWithCredentials(
        credentials,
        s3Key,
        expiresIn,
      );

    return presignedUrl;
  }
}

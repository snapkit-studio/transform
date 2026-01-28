import { TIMEOUT_CONFIG } from '@/config/timeout.config';
import { LoggerService } from '@/logger/logger.service';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  BadRequestException,
  Injectable,
  RequestTimeoutException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// 환경변수에서 S3 정보 불러오기

export interface S3Credentials {
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  region: string;
}

@Injectable()
export class S3Service {
  private readonly s3: S3Client;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {
    this.s3 = new S3Client({
      region: this.configService.get<string>('AWS_S3_REGION'),
      credentials: {
        accessKeyId: this.configService.get<string>(
          'AWS_CREDENTIAL_ACCESS_KEY',
        ) as string,
        secretAccessKey: this.configService.get<string>(
          'AWS_CREDENTIAL_SECRET_ACCESS_KEY',
        ) as string,
      },
    });
  }

  /**
   * 기본 S3 자격증명 가져오기
   * 환경변수에서 AWS 자격증명을 가져옵니다.
   * @returns S3 자격증명
   */
  getDefaultCredentials(): S3Credentials {
    return {
      accessKeyId: this.configService.get<string>(
        'AWS_CREDENTIAL_ACCESS_KEY',
      ) as string,
      secretAccessKey: this.configService.get<string>(
        'AWS_CREDENTIAL_SECRET_ACCESS_KEY',
      ) as string,
      bucketName: this.configService.get<string>('AWS_S3_BUCKET') as string,
      region: this.configService.get<string>('AWS_S3_REGION') as string,
    };
  }

  /**
   * storageType을 기반으로 S3 자격증명 가져오기
   * 현재는 모든 storageType에 대해 기본 자격증명 반환
   * @param _storageType - 스토리지 타입 (현재 미사용)
   * @returns S3 자격증명
   */
  getCredentialsForResource(_storageType: string): S3Credentials {
    return this.getDefaultCredentials();
  }

  /**
   * 동적 자격증명으로 S3Client 생성
   */
  private createS3Client(credentials: S3Credentials): S3Client {
    return new S3Client({
      region: credentials.region,
      credentials: {
        accessKeyId: credentials.accessKeyId,
        secretAccessKey: credentials.secretAccessKey,
      },
    });
  }

  async checkFileExists(imageKey: string) {
    const { ContentLength } = await this.s3.send(
      new HeadObjectCommand({
        Bucket: this.configService.get<string>('AWS_S3_BUCKET'),
        Key: imageKey,
      }),
    );

    return Boolean(ContentLength && ContentLength > 0);
  }

  /**
   * [비용 계산]
   * - 요청 비용: 0.0004 USD/1000회
   * - 데이터 전송 비용: S3 → 인터넷 최초 1GB/월 무료, 이후 0.114 USD/GB (1~10TB)
   *
   * = 비용이 들기 때문에 이 방식을 사용하지 않고 cloudfront url을 fetch하는 방식으로 사용 중, (캐싱된)cloudfront url을 사용하는 경우 비용은 무료이며 매우 빠름
   */
  // 파일 다운로드 (signed url X, 직접 stream)
  // async getFileStream(
  //   organizationSlug: string,
  //   filename: string,
  // ): Promise<Readable> {
  //   const key = `${organizationSlug}/${filename}`;
  //   const { Body } = await this.s3.send(
  //     new GetObjectCommand({
  //       Bucket: this.configService.get<string>('AWS_S3_BUCKET'),
  //       Key: key,
  //     }),
  //   );
  //   return Body as Readable;
  // }

  // 파일 삭제
  async deleteFile(organizationSlug: string, imageId: string): Promise<void> {
    const key = `${organizationSlug}/${imageId}`;
    const startTime = Date.now();

    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: this.configService.get<string>('AWS_S3_BUCKET'),
          Key: key,
        }),
      );

      const duration = Date.now() - startTime;

      this.logger.log('S3 파일 삭제 완료', {
        context: 'S3Service.deleteFile',
        key,
        duration: `${duration}ms`,
      });
    } catch (e) {
      const duration = Date.now() - startTime;

      this.logger.logError(
        'S3Service.deleteFile',
        'S3 파일 삭제 실패',
        e as Error,
        {
          key,
          duration: `${duration}ms`,
        },
      );

      throw new BadRequestException('파일 삭제 실패');
    }
  }

  /**
   * S3 Pre-signed URL 생성 (동적 자격증명 사용)
   *
   * @param credentials - AWS 자격증명
   * @param key - S3 객체 키
   * @param expiresIn - URL 유효 시간 (초 단위, 기본 3600초 = 1시간)
   * @returns Pre-signed URL
   */
  async generatePresignedUrlWithCredentials(
    credentials: S3Credentials,
    key: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    const startTime = Date.now();

    try {
      // 동적 S3Client 생성
      const s3Client = this.createS3Client(credentials);

      // GetObjectCommand 생성
      const command = new GetObjectCommand({
        Bucket: credentials.bucketName,
        Key: key,
      });

      // Pre-signed URL 생성
      // Note: @smithy/types 버전 불일치로 인한 타입 에러 회피
      const presignedUrl = await getSignedUrl(s3Client as any, command as any, {
        expiresIn,
      });

      const duration = Date.now() - startTime;

      this.logger.log('S3 Pre-signed URL 생성 완료 (동적 자격증명)', {
        context: 'S3Service.generatePresignedUrlWithCredentials',
        bucket: credentials.bucketName,
        key,
        expiresIn,
        duration: `${duration}ms`,
      });

      return presignedUrl;
    } catch (e) {
      const duration = Date.now() - startTime;

      this.logger.logError(
        'S3Service.generatePresignedUrlWithCredentials',
        'Pre-signed URL 생성 실패 (동적 자격증명)',
        e as Error,
        {
          bucket: credentials.bucketName,
          key,
          expiresIn,
          duration: `${duration}ms`,
        },
      );

      throw new BadRequestException('Pre-signed URL 생성 실패');
    }
  }

  /**
   * S3 객체 메타데이터 가져오기 (동적 자격증명)
   * - HeadObject로 파일 크기와 타입만 확인 (다운로드 없음)
   * - GET 요청에서 파일 크기를 사전에 확인하기 위함
   *
   * @param credentials - AWS 자격증명
   * @param key - S3 객체 키
   * @returns 객체 메타데이터 (ContentLength, ContentType)
   */
  async getObjectMetadata(
    credentials: S3Credentials,
    key: string,
  ): Promise<{ ContentLength?: number; ContentType?: string }> {
    const startTime = Date.now();
    const s3Client = this.createS3Client(credentials);

    // AbortController로 타임아웃 구현 (HeadObject는 빠르므로 5초)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 5000);

    try {
      const response = await s3Client.send(
        new HeadObjectCommand({
          Bucket: credentials.bucketName,
          Key: key,
        }),
        { abortSignal: controller.signal },
      );

      clearTimeout(timeoutId);
      const duration = Date.now() - startTime;

      this.logger.log('S3 객체 메타데이터 조회 완료', {
        context: 'S3Service.getObjectMetadata',
        key,
        bucket: credentials.bucketName,
        contentType: response.ContentType,
        size: response.ContentLength
          ? `${(response.ContentLength / 1024).toFixed(2)}KB`
          : 'unknown',
        duration: `${duration}ms`,
      });

      return {
        ContentLength: response.ContentLength,
        ContentType: response.ContentType,
      };
    } catch (error) {
      clearTimeout(timeoutId);
      const duration = Date.now() - startTime;

      const isAbortError =
        error instanceof Error && error.name === 'AbortError';

      if (isAbortError) {
        this.logger.warn('S3 메타데이터 조회 타임아웃', {
          context: 'S3Service.getObjectMetadata',
          key,
          duration: `${duration}ms`,
        });
        throw new RequestTimeoutException(
          'S3 metadata fetch timeout after 5000ms',
        );
      }

      const errorWithMetadata = error as {
        name?: string;
        $metadata?: { httpStatusCode?: number };
      };
      const isNoSuchKeyError =
        error instanceof Error &&
        (error.name === 'NoSuchKey' ||
          errorWithMetadata.$metadata?.httpStatusCode === 404);

      if (isNoSuchKeyError) {
        this.logger.log('S3 객체를 찾을 수 없음 (404)', {
          context: 'S3Service.getObjectMetadata',
          key,
          duration: `${duration}ms`,
        });
      } else {
        this.logger.logError(
          'S3Service.getObjectMetadata',
          'S3 메타데이터 조회 실패',
          error as Error,
          {
            key,
            bucket: credentials.bucketName,
            duration: `${duration}ms`,
          },
        );
      }

      if (error instanceof Error) {
        throw error;
      }
      throw new Error(error as string);
    }
  }

  /**
   * 동적 자격증명으로 S3에서 객체 가져오기 (신규)
   * - storageType에 따라 다른 자격증명 사용
   * - 타임아웃: 25초
   */
  async getObjectWithCredentials(
    credentials: S3Credentials,
    key: string,
  ): Promise<{ Body: any; ContentType?: string; ContentLength?: number }> {
    const startTime = Date.now();
    const s3Client = this.createS3Client(credentials);

    // AbortController로 타임아웃 구현
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, TIMEOUT_CONFIG.S3_FETCH);

    try {
      const response = await s3Client.send(
        new GetObjectCommand({
          Bucket: credentials.bucketName,
          Key: key,
        }),
        { abortSignal: controller.signal },
      );

      clearTimeout(timeoutId);
      const duration = Date.now() - startTime;

      this.logger.log('S3 객체 다운로드 완료 (동적 자격증명)', {
        context: 'S3Service.getObjectWithCredentials',
        key,
        bucket: credentials.bucketName,
        contentType: response.ContentType,
        size: response.ContentLength
          ? `${(response.ContentLength / 1024).toFixed(2)}KB`
          : 'unknown',
        duration: `${duration}ms`,
      });

      return {
        Body: response.Body,
        ContentType: response.ContentType,
        ContentLength: response.ContentLength,
      };
    } catch (error) {
      clearTimeout(timeoutId);
      const duration = Date.now() - startTime;

      const isAbortError =
        error instanceof Error && error.name === 'AbortError';

      if (isAbortError) {
        this.logger.warn('S3 객체 다운로드 타임아웃', {
          context: 'S3Service.getObjectWithCredentials',
          key,
          duration: `${duration}ms`,
        });
        throw new RequestTimeoutException(
          `S3 fetch timeout after ${TIMEOUT_CONFIG.S3_FETCH}ms`,
        );
      }

      const errorWithMetadata = error as {
        name?: string;
        $metadata?: { httpStatusCode?: number };
      };
      const isNoSuchKeyError =
        error instanceof Error &&
        (error.name === 'NoSuchKey' ||
          errorWithMetadata.$metadata?.httpStatusCode === 404);

      if (isNoSuchKeyError) {
        this.logger.log('S3 객체를 찾을 수 없음 (404)', {
          context: 'S3Service.getObjectWithCredentials',
          key,
          bucket: credentials.bucketName,
          region: credentials.region,
          duration: `${duration}ms`,
        });
      } else {
        this.logger.logError(
          'S3Service.getObjectWithCredentials',
          'S3 객체 다운로드 실패',
          error as Error,
          {
            key,
            bucket: credentials.bucketName,
            duration: `${duration}ms`,
          },
        );
      }

      if (error instanceof Error) {
        throw error;
      }
      throw new Error(error as string);
    }
  }

  /**
   * Fallback용 원본 리소스 가져오기
   * - 타임아웃 실패 시 재시도용으로, 타임아웃을 2배로 연장 (50초)
   * - 변환 없이 원본만 가져오기
   */
  async getObjectForFallback(
    credentials: S3Credentials,
    key: string,
  ): Promise<{ Body: any; ContentType?: string; ContentLength?: number }> {
    const startTime = Date.now();
    const s3Client = this.createS3Client(credentials);

    // Fallback은 타임아웃을 2배로 연장 (50초)
    const fallbackTimeout = TIMEOUT_CONFIG.S3_FETCH * 2;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, fallbackTimeout);

    try {
      const response = await s3Client.send(
        new GetObjectCommand({
          Bucket: credentials.bucketName,
          Key: key,
        }),
        { abortSignal: controller.signal },
      );

      clearTimeout(timeoutId);
      const duration = Date.now() - startTime;

      this.logger.log('원본 리소스 다운로드 완료 (Fallback)', {
        context: 'S3Service.getObjectForFallback',
        key,
        bucket: credentials.bucketName,
        contentType: response.ContentType,
        size: response.ContentLength
          ? `${(response.ContentLength / 1024).toFixed(2)}KB`
          : 'unknown',
        duration: `${duration}ms`,
      });

      return {
        Body: response.Body,
        ContentType: response.ContentType,
        ContentLength: response.ContentLength,
      };
    } catch (error) {
      clearTimeout(timeoutId);
      const duration = Date.now() - startTime;

      const isAbortError =
        error instanceof Error && error.name === 'AbortError';

      if (isAbortError) {
        this.logger.error('Fallback 원본 다운로드도 타임아웃', {
          context: 'S3Service.getObjectForFallback',
          key,
          duration: `${duration}ms`,
          timeout: `${fallbackTimeout}ms`,
        });
        throw new RequestTimeoutException(
          `Fallback S3 fetch timeout after ${fallbackTimeout}ms`,
        );
      }

      const errorWithMetadata = error as {
        name?: string;
        $metadata?: { httpStatusCode?: number };
      };
      const isNoSuchKeyError =
        error instanceof Error &&
        (error.name === 'NoSuchKey' ||
          errorWithMetadata.$metadata?.httpStatusCode === 404);

      if (isNoSuchKeyError) {
        this.logger.log('S3 객체를 찾을 수 없음 (404) - Fallback', {
          context: 'S3Service.getObjectForFallback',
          key,
          duration: `${duration}ms`,
        });
      } else {
        this.logger.logError(
          'S3Service.getObjectForFallback',
          'Fallback 원본 다운로드 실패',
          error as Error,
          {
            key,
            bucket: credentials.bucketName,
            duration: `${duration}ms`,
          },
        );
      }

      if (error instanceof Error) {
        throw error;
      }
      throw new Error(error as string);
    }
  }
}

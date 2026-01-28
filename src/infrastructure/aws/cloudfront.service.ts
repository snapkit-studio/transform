import {
  CloudFrontClient,
  CreateInvalidationCommand,
} from '@aws-sdk/client-cloudfront';

import { TIMEOUT_CONFIG } from '@/config/timeout.config';
import { LoggerService } from '@/logger/logger.service';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CloudfrontService {
  private readonly REGION: string;
  private readonly cloudfront: CloudFrontClient;
  private readonly allowedDomains: string[];

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {
    this.REGION = this.configService.get<string>('AWS_S3_REGION') as string;
    const credentials = {
      accessKeyId: this.configService.get<string>(
        'AWS_CREDENTIAL_ACCESS_KEY',
      ) as string,
      secretAccessKey: this.configService.get<string>(
        'AWS_CREDENTIAL_SECRET_ACCESS_KEY',
      ) as string,
    };

    this.cloudfront = new CloudFrontClient({
      region: this.REGION,
      credentials,
    });

    // 허용된 이미지 도메인 목록 (하드코딩)
    this.allowedDomains = [
      'cloudfront.net',

      's3.amazonaws.com',
      's3.ap-northeast-2.amazonaws.com',
    ];
  }

  async invalidateCloudFrontCacheByKeys(keys: string[]) {
    await this.cloudfront.send(
      new CreateInvalidationCommand({
        DistributionId: this.configService.get<string>(
          'AWS_CF_CDN_DISTRIBUTION_ID',
        ),
        InvalidationBatch: {
          CallerReference: uuidv4(),
          Paths: {
            Quantity: keys.length,
            Items: keys,
          },
        },
      }),
    );
  }

  /**
   * URL 유효성 검증 (화이트리스트 도메인 확인)
   */
  private validateImageUrl(url: string): void {
    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname;

      // 허용된 도메인이 설정되어 있지 않으면 모든 도메인 허용
      if (this.allowedDomains.length === 0) {
        return;
      }

      // 도메인이 허용 목록에 있는지 확인
      const isAllowed = this.allowedDomains.some(
        (allowedDomain) =>
          hostname === allowedDomain || hostname.endsWith(`.${allowedDomain}`),
      );

      if (!isAllowed) {
        // 보안: 허용된 도메인 목록 노출 방지
        this.logger.warn('허용되지 않은 도메인 접근 시도', {
          context: 'CloudfrontService.validateImageUrl',
          attemptedHostname: hostname,
          allowedDomains: this.allowedDomains,
        });

        throw new BadRequestException('도메인이 허용되지 않습니다.');
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('유효하지 않은 URL 형식입니다.');
    }
  }

  /**
   * CloudFront URL에서 이미지 가져오기
   *
   * @param url - 이미지 URL
   */
  async fetchImage(url: string): Promise<{
    buffer: Buffer;
    contentType: string;
  }> {
    const startTime = Date.now();

    // URL 유효성 검증
    this.validateImageUrl(url);

    try {
      // fetch API를 사용하여 이미지 다운로드
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        TIMEOUT_CONFIG.CLOUDFRONT_FETCH,
      );

      const response = await fetch(url, {
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Content-Type 확인
      const contentType = response.headers.get('content-type') || 'image/jpeg';

      // 이미지 타입 검증
      if (!contentType.startsWith('image/')) {
        throw new BadRequestException('이미지 파일이 아닙니다.');
      }

      // ArrayBuffer를 Buffer로 변환
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // 최대 크기 검증 (50MB)
      const maxSize = 50 * 1024 * 1024;
      if (buffer.length > maxSize) {
        throw new BadRequestException('이미지 크기가 너무 큽니다. (최대 50MB)');
      }

      const duration = Date.now() - startTime;

      this.logger.log('CloudFront 이미지 다운로드 완료', {
        context: 'CloudfrontService.fetchImage',
        url,
        contentType,
        size: `${(buffer.length / 1024).toFixed(2)}KB`,
        duration: `${duration}ms`,
      });

      return {
        buffer,
        contentType,
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      if (error instanceof BadRequestException) {
        this.logger.warn('CloudFront 이미지 다운로드 검증 실패', {
          context: 'CloudfrontService.fetchImage',
          url,
          message: error.message,
          duration: `${duration}ms`,
        });
        throw error;
      }

      // 타임아웃 에러
      if (error instanceof Error && error.name === 'AbortError') {
        this.logger.warn('CloudFront 이미지 다운로드 타임아웃', {
          context: 'CloudfrontService.fetchImage',
          url,
          duration: `${duration}ms`,
          timeout: `${TIMEOUT_CONFIG.CLOUDFRONT_FETCH}ms`,
        });
        throw new BadRequestException(
          `이미지 다운로드 타임아웃 (${TIMEOUT_CONFIG.CLOUDFRONT_FETCH}ms 초과)`,
        );
      }

      this.logger.logError(
        'CloudfrontService.fetchImage',
        'CloudFront 이미지 다운로드 실패',
        error as Error,
        {
          url,
          duration: `${duration}ms`,
        },
      );

      throw new BadRequestException(
        `이미지를 가져올 수 없습니다: ${error instanceof Error ? error.message : '알 수 없는 오류'}`,
      );
    }
  }
}

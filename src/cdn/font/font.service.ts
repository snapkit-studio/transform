import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import {
  FontTransformParams,
  hasFontTransform,
} from './types/font-transform.types';
import { subsetFontFile, convertFontFormat } from '@/common/utils/font.util';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type {
  StreamingResponse,
  BufferResponse,
} from '@/common/types/resource-processing.types';

/**
 * Font Service
 * 폰트 파일 처리 서비스
 *
 * Stage 3: 폰트 최적화 완료
 * - ✅ 폰트 서브셋팅 (subset-font)
 * - ✅ 유니코드 범위 추출
 * - ✅ WOFF/WOFF2/TTF 포맷 변환
 */
@Injectable()
export class FontService implements IResourceService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
    private readonly streamingService: ResourceStreamingService,
  ) {}

  /**
   * 원본 폰트 파일 가져오기
   * IResourceService 인터페이스 구현
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param fontKey S3 객체 키
   */
  async getOriginalResource(
    storageType: string,
    fontKey: string,
  ): Promise<BufferResponse | null> {
    return this.getOriginalFont(storageType, fontKey);
  }

  /**
   * 원본 폰트 파일 가져오기 (레거시 호환)
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param filePath 파일 경로 (organizationId 포함)
   */
  public async getOriginalFont(
    storageType: string,
    filePath: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      const fontObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );
      if (!fontObject.Body)
        throw new Error(`폰트를 찾을 수 없습니다: ${s3Key}`);

      let fontBuffer: Buffer;
      if (fontObject.Body instanceof Buffer) {
        fontBuffer = fontObject.Body;
      } else {
        const chunks: Buffer[] = [];
        for await (const chunk of fontObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        fontBuffer = Buffer.concat(chunks);
      }

      let contentType = fontObject.ContentType;
      if (!contentType) {
        const extension = filePath.split('.').pop()?.toLowerCase();
        contentType = this.getContentTypeFromExtension(extension || 'woff2');
      }

      this.logger.log('원본 폰트 로드 완료', {
        context: 'FontService.getOriginalFont',
        storageType,
        filePath,
        size: `${(fontBuffer.length / 1024).toFixed(2)}KB`,
      });

      return { buffer: fontBuffer, contentType };
    } catch (error) {
      this.logger.logError(
        'FontService.getOriginalFont',
        '폰트 로드 실패',
        error as Error,
        { storageType, filePath },
      );
      return null;
    }
  }

  /**
   * 스트리밍 방식으로 원본 폰트 가져오기
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async getOriginalResourceStream(
    storageType: string,
    fontKey: string,
  ): Promise<StreamingResponse> {
    return this.streamingService.getResourceStream(
      'font',
      storageType,
      fontKey,
      (extension) => this.getContentTypeFromExtension(extension),
    );
  }

  /**
   * S3 Pre-signed URL 생성
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async generatePresignedUrl(
    storageType: string,
    fontKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    return this.streamingService.generatePresignedUrl(
      storageType,
      fontKey,
      expiresIn,
    );
  }

  /**
   * 폰트 변환 처리
   * IResourceService 인터페이스 구현
   */
  async transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
  ): Promise<BufferResponse> {
    return this.transformFont(
      originalBuffer,
      transformParams as FontTransformParams,
    );
  }

  /**
   * 폰트 변환 처리 (레거시 호환)
   * @param originalBuffer 원본 폰트 버퍼
   * @param transform 변환 파라미터
   */
  public async transformFont(
    originalBuffer: Buffer,
    transform: FontTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    try {
      // 변환 파라미터가 없으면 원본 반환
      if (!hasFontTransform(transform)) {
        return {
          buffer: originalBuffer,
          contentType: 'font/woff2',
        };
      }

      let resultBuffer = originalBuffer;
      let contentType = 'font/woff2';

      // 1. 서브셋팅 (텍스트 또는 유니코드 범위)
      if (transform.subset || transform.unicodeRange) {
        const rawFormat = transform.format || 'woff2';
        const targetFormat = this.normalizeFormat(rawFormat);
        const subsetFormat = this.mapToSubsetFormat(targetFormat);

        resultBuffer = await subsetFontFile(originalBuffer, {
          text: transform.subset,
          unicodeRange: transform.unicodeRange,
          targetFormat: subsetFormat,
        });

        contentType = this.getContentTypeFromExtension(targetFormat);

        this.logger.log('폰트 서브셋팅 완료', {
          context: 'FontService.transformFont',
          subset: transform.subset,
          unicodeRange: transform.unicodeRange,
          originalSize: `${(originalBuffer.length / 1024).toFixed(2)}KB`,
          optimizedSize: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
          reduction: `${(((originalBuffer.length - resultBuffer.length) / originalBuffer.length) * 100).toFixed(1)}%`,
        });

        return { buffer: resultBuffer, contentType };
      }

      // 2. 포맷 변환 요청 (서브셋팅 없이)
      // ⚠️ 현재 subset-font 제약으로 순수 포맷 변환 불가
      // 원본을 그대로 반환합니다
      if (transform.toWoff2 || transform.format) {
        const rawFormat = transform.format || 'woff2';
        const targetFormat = this.normalizeFormat(rawFormat);
        const subsetFormat = this.mapToSubsetFormat(targetFormat);

        // convertFontFormat은 현재 원본을 그대로 반환
        resultBuffer = await convertFontFormat(originalBuffer, subsetFormat);

        contentType = this.getContentTypeFromExtension(targetFormat);

        this.logger.log('폰트 원본 반환 (포맷 변환 미지원)', {
          context: 'FontService.transformFont',
          requestedFormat: targetFormat,
          size: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
          note: 'subset-font 제약으로 서브셋팅 없는 포맷 변환 불가',
        });

        return { buffer: resultBuffer, contentType };
      }

      // 변환 파라미터가 있지만 처리되지 않은 경우 원본 반환
      return { buffer: originalBuffer, contentType: 'font/woff2' };
    } catch (error) {
      this.logger.logError(
        'FontService.transformFont',
        '폰트 변환 실패',
        error as Error,
        { transform },
      );
      throw error;
    }
  }

  /**
   * 포맷 정규화 (auto, eot 등을 지원 포맷으로 변환)
   */
  private normalizeFormat(
    format: 'woff' | 'woff2' | 'ttf' | 'otf' | 'eot' | 'auto',
  ): 'woff' | 'woff2' | 'ttf' | 'otf' {
    if (format === 'auto' || format === 'eot') {
      return 'woff2'; // 기본 포맷으로 변환
    }
    return format;
  }

  /**
   * subset-font 포맷으로 매핑
   * ttf/otf → truetype
   */
  private mapToSubsetFormat(
    format: 'woff' | 'woff2' | 'ttf' | 'otf',
  ): 'woff' | 'woff2' | 'truetype' {
    if (format === 'ttf' || format === 'otf') {
      return 'truetype';
    }
    return format;
  }

  private getContentTypeFromExtension(extension: string): string {
    const mimeTypes: Record<string, string> = {
      woff: 'font/woff',
      woff2: 'font/woff2',
      ttf: 'font/ttf',
      otf: 'font/otf',
      eot: 'application/vnd.ms-fontobject',
      truetype: 'font/ttf',
    };
    return mimeTypes[extension] || 'font/woff2';
  }
}

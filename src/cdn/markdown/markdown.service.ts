import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import {
  MarkdownTransformParams,
  hasMarkdownTransform,
  getMarkdownMimeType,
} from './types/markdown-transform.types';
import {
  convertMarkdownToHtml,
  extractFrontmatter,
  applyTheme,
} from '@/common/utils/markdown.util';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type {
  StreamingResponse,
  BufferResponse,
} from '@/common/types/resource-processing.types';

/**
 * Markdown Service
 * 마크다운 파일 처리 서비스
 *
 * 구현 기능:
 * - ✅ 마크다운 → HTML 변환 (marked)
 * - ✅ Front-matter 메타데이터 추출 (gray-matter)
 * - ✅ HTML 정제 (XSS 방지)
 * - ✅ CSS 테마 적용
 */
@Injectable()
export class MarkdownService implements IResourceService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
    private readonly streamingService: ResourceStreamingService,
  ) {}

  /**
   * 원본 리소스 파일 가져오기
   * IResourceService 인터페이스 구현
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param markdownKey S3 객체 키
   */
  async getOriginalResource(
    storageType: string,
    markdownKey: string,
  ): Promise<BufferResponse | null> {
    return this.getOriginalMarkdown(storageType, markdownKey);
  }

  /**
   * 원본 마크다운 파일 가져오기 (레거시 호환)
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param filePath 파일 경로 (organizationId 포함)
   */
  async getOriginalMarkdown(
    storageType: string,
    filePath: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      const mdObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );
      if (!mdObject.Body)
        throw new Error(`마크다운 파일을 찾을 수 없습니다: ${s3Key}`);

      let mdBuffer: Buffer;
      if (mdObject.Body instanceof Buffer) {
        mdBuffer = mdObject.Body;
      } else {
        const chunks: Buffer[] = [];
        for await (const chunk of mdObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        mdBuffer = Buffer.concat(chunks);
      }

      const contentType = mdObject.ContentType || 'text/markdown';

      this.logger.log('원본 마크다운 로드 완료', {
        context: 'MarkdownService.getOriginalMarkdown',
        storageType,
        filePath,
        size: `${(mdBuffer.length / 1024).toFixed(2)}KB`,
      });

      return { buffer: mdBuffer, contentType };
    } catch (error) {
      this.logger.logError(
        'MarkdownService.getOriginalMarkdown',
        '마크다운 로드 실패',
        error as Error,
        { storageType, filePath },
      );
      return null;
    }
  }

  /**
   * 스트리밍 방식으로 원본 마크다운 가져오기
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async getOriginalResourceStream(
    storageType: string,
    markdownKey: string,
  ): Promise<StreamingResponse> {
    return this.streamingService.getResourceStream(
      'markdown',
      storageType,
      markdownKey,
      (extension) => (extension === 'md' ? 'text/markdown' : 'text/plain'),
    );
  }

  /**
   * S3 Pre-signed URL 생성
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async generatePresignedUrl(
    storageType: string,
    markdownKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    return this.streamingService.generatePresignedUrl(
      storageType,
      markdownKey,
      expiresIn,
    );
  }

  /**
   * 마크다운 변환 처리
   * IResourceService 인터페이스 구현
   */
  async transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
  ): Promise<BufferResponse> {
    return this.transformMarkdown(
      originalBuffer,
      transformParams as MarkdownTransformParams,
    );
  }

  /**
   * 마크다운 변환 처리 (레거시 호환)
   * @param originalBuffer 원본 마크다운 버퍼
   * @param transform 변환 파라미터
   */
  async transformMarkdown(
    originalBuffer: Buffer,
    transform: MarkdownTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    try {
      // 변환 파라미터가 없으면 원본 반환
      if (!hasMarkdownTransform(transform)) {
        return {
          buffer: originalBuffer,
          contentType: 'text/markdown',
        };
      }

      const markdownText = originalBuffer.toString('utf-8');

      // format이 json이거나 extractMeta가 true면 메타데이터만 추출
      if (transform.format === 'json' || transform.extractMeta) {
        return this.extractMetadataAsJson(markdownText);
      }

      // 기본: HTML 변환
      return await this.convertToHtml(markdownText, transform);
    } catch (error) {
      this.logger.logError(
        'MarkdownService.transformMarkdown',
        '마크다운 변환 실패',
        error as Error,
        { transform },
      );

      // 에러 발생 시 원본 반환
      return {
        buffer: originalBuffer,
        contentType: 'text/markdown',
      };
    }
  }

  /**
   * 메타데이터만 JSON으로 추출
   */
  private extractMetadataAsJson(markdownText: string): {
    buffer: Buffer;
    contentType: string;
  } {
    const meta = extractFrontmatter(markdownText);

    const jsonData = meta
      ? {
          metadata: meta.data,
          hasContent: meta.content.trim().length > 0,
          contentLength: meta.content.length,
        }
      : {
          metadata: {},
          hasContent: markdownText.trim().length > 0,
          contentLength: markdownText.length,
        };

    const jsonBuffer = Buffer.from(JSON.stringify(jsonData, null, 2), 'utf-8');

    return {
      buffer: jsonBuffer,
      contentType: 'application/json',
    };
  }

  /**
   * 마크다운을 HTML로 변환
   */
  private async convertToHtml(
    markdownText: string,
    transform: MarkdownTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    // Front-matter 제거 (HTML 변환 시 불필요)
    let contentToConvert = markdownText;
    const meta = extractFrontmatter(markdownText);
    if (meta) {
      contentToConvert = meta.content;
    }

    // 마크다운 → HTML 변환
    let html = await convertMarkdownToHtml(contentToConvert, {
      sanitize: transform.sanitize ?? true, // 기본값: sanitize 적용
      gfm: true,
      breaks: false,
    });

    // 테마 적용
    if (transform.theme) {
      html = applyTheme(html, transform.theme);
    }

    const htmlBuffer = Buffer.from(html, 'utf-8');

    return {
      buffer: htmlBuffer,
      contentType: getMarkdownMimeType('html'),
    };
  }

  /**
   * 확장자로부터 Content-Type 추정
   */
  private getContentTypeFromExtension(extension: string): string {
    const mimeTypes: Record<string, string> = {
      md: 'text/markdown',
      markdown: 'text/markdown',
      mdown: 'text/markdown',
      mkd: 'text/markdown',
      mkdn: 'text/markdown',
    };

    return mimeTypes[extension.toLowerCase()] || 'text/markdown';
  }
}

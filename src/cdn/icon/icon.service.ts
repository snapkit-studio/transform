import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import {
  IconTransformParams,
  hasIconTransform,
} from './types/icon-transform.types';
import { optimize } from 'svgo';
import sharp from 'sharp';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type {
  StreamingResponse,
  BufferResponse,
} from '@/common/types/resource-processing.types';

/**
 * Icon Service
 * 아이콘 파일 처리 서비스
 *
 * 주요 기능:
 * - ✅ SVG 최적화 (SVGO)
 * - ✅ 색상 변경 (color, fill, stroke)
 * - ✅ 크기 조정 (size, width, height)
 * - ✅ ViewBox 조정
 * - ✅ 래스터 변환 (PNG, WebP, AVIF)
 * - ✅ Data URI 생성
 */
@Injectable()
export class IconService implements IResourceService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
    private readonly streamingService: ResourceStreamingService,
  ) {}

  /**
   * 원본 아이콘 파일 가져오기
   * IResourceService 인터페이스 구현
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param iconKey S3 객체 키
   */
  async getOriginalResource(
    storageType: string,
    iconKey: string,
  ): Promise<BufferResponse | null> {
    return this.getOriginalIcon(storageType, iconKey);
  }

  /**
   * 원본 아이콘 파일 가져오기 (레거시 호환)
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param filePath 파일 경로 (organizationId 포함)
   */
  public async getOriginalIcon(
    storageType: string,
    filePath: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      const credentials = this.s3Service.getCredentialsForResource(storageType);
      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);
      const iconObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );
      if (!iconObject.Body)
        throw new Error(`아이콘을 찾을 수 없습니다: ${s3Key}`);
      let iconBuffer: Buffer;
      if (iconObject.Body instanceof Buffer) {
        iconBuffer = iconObject.Body;
      } else {
        const chunks: Buffer[] = [];
        for await (const chunk of iconObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        iconBuffer = Buffer.concat(chunks);
      }
      const contentType = iconObject.ContentType || 'image/svg+xml';
      this.logger.log('원본 아이콘 로드 완료', {
        context: 'IconService.getOriginalIcon',
        storageType,
        filePath,
        size: `${(iconBuffer.length / 1024).toFixed(2)}KB`,
      });
      return { buffer: iconBuffer, contentType };
    } catch (error) {
      this.logger.logError(
        'IconService.getOriginalIcon',
        '아이콘 로드 실패',
        error as Error,
        { storageType, filePath },
      );
      return null;
    }
  }

  /**
   * 스트리밍 방식으로 원본 아이콘 가져오기
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async getOriginalResourceStream(
    storageType: string,
    iconKey: string,
  ): Promise<StreamingResponse> {
    return this.streamingService.getResourceStream(
      'icon',
      storageType,
      iconKey,
      (extension) =>
        extension === 'svg' ? 'image/svg+xml' : 'application/octet-stream',
    );
  }

  /**
   * S3 Pre-signed URL 생성
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async generatePresignedUrl(
    storageType: string,
    iconKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    return this.streamingService.generatePresignedUrl(
      storageType,
      iconKey,
      expiresIn,
    );
  }

  /**
   * 아이콘 변환 처리
   * IResourceService 인터페이스 구현
   */
  async transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
  ): Promise<BufferResponse> {
    return this.transformIcon(
      originalBuffer,
      transformParams as IconTransformParams,
    );
  }

  /**
   * 아이콘 변환 처리 (레거시 호환)
   * @param originalBuffer 원본 아이콘 버퍼
   * @param transform 변환 파라미터
   */
  public async transformIcon(
    originalBuffer: Buffer,
    transform: IconTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    try {
      // 변환 파라미터가 없으면 원본 반환
      if (!hasIconTransform(transform)) {
        return {
          buffer: originalBuffer,
          contentType: 'image/svg+xml',
        };
      }

      let svgString = originalBuffer.toString('utf-8');

      // 1. 색상 변경
      if (transform.color || transform.fill || transform.stroke) {
        svgString = this.changeSVGColor(svgString, transform);
        this.logger.log('SVG 색상 변경 완료', {
          context: 'IconService.transformIcon',
          color: transform.color,
          fill: transform.fill,
          stroke: transform.stroke,
        });
      }

      // 2. 선 굵기 조정
      if (transform.strokeWidth !== undefined) {
        svgString = this.changeStrokeWidth(svgString, transform.strokeWidth);
        this.logger.log('SVG 선 굵기 변경 완료', {
          context: 'IconService.transformIcon',
          strokeWidth: transform.strokeWidth,
        });
      }

      // 3. ViewBox 조정
      if (transform.viewBox) {
        svgString = this.adjustViewBox(svgString, transform.viewBox);
        this.logger.log('SVG ViewBox 조정 완료', {
          context: 'IconService.transformIcon',
          viewBox: transform.viewBox,
        });
      }

      // 4. 크기 조정 (SVG 속성 변경)
      if (transform.size || transform.width || transform.height) {
        svgString = this.resizeSVG(svgString, transform);
        this.logger.log('SVG 크기 조정 완료', {
          context: 'IconService.transformIcon',
          size: transform.size,
          width: transform.width,
          height: transform.height,
        });
      }

      // 5. SVG 최적화
      if (transform.optimize || transform.minify || transform.removeMetadata) {
        svgString = this.optimizeSVG(svgString, transform);
        this.logger.log('SVG 최적화 완료', {
          context: 'IconService.transformIcon',
          optimize: transform.optimize,
          minify: transform.minify,
          removeMetadata: transform.removeMetadata,
        });
      }

      // 6. 포맷 변환
      if (transform.format && transform.format !== 'svg') {
        return this.convertToFormat(svgString, transform);
      }

      // SVG 반환
      return {
        buffer: Buffer.from(svgString, 'utf-8'),
        contentType: 'image/svg+xml',
      };
    } catch (error) {
      this.logger.logError(
        'IconService.transformIcon',
        '아이콘 변환 실패',
        error as Error,
        { transform },
      );
      throw error;
    }
  }

  /**
   * SVG 색상 변경
   */
  private changeSVGColor(
    svgString: string,
    transform: IconTransformParams,
  ): string {
    let result = svgString;

    // fill 속성 변경
    if (transform.fill !== undefined) {
      // 기존 fill 속성을 모두 변경
      result = result.replace(/fill="[^"]*"/g, `fill="${transform.fill}"`);
      result = result.replace(/fill='[^']*'/g, `fill="${transform.fill}"`);

      // fill 속성이 없는 경우 svg 태그에 추가
      if (!result.includes('fill=')) {
        result = result.replace(/<svg/, `<svg fill="${transform.fill}"`);
      }
    }

    // stroke 속성 변경
    if (transform.stroke) {
      result = result.replace(
        /stroke="[^"]*"/g,
        `stroke="${transform.stroke}"`,
      );
      result = result.replace(
        /stroke='[^']*'/g,
        `stroke="${transform.stroke}"`,
      );

      if (!result.includes('stroke=')) {
        result = result.replace(/<svg/, `<svg stroke="${transform.stroke}"`);
      }
    }

    // color 속성은 fill과 동일하게 처리 (간소화)
    if (transform.color && !transform.fill) {
      result = result.replace(/fill="[^"]*"/g, `fill="${transform.color}"`);
      result = result.replace(/fill='[^']*'/g, `fill="${transform.color}"`);

      if (!result.includes('fill=')) {
        result = result.replace(/<svg/, `<svg fill="${transform.color}"`);
      }
    }

    return result;
  }

  /**
   * SVG 선 굵기 변경
   */
  private changeStrokeWidth(svgString: string, strokeWidth: number): string {
    let result = svgString;

    // 기존 stroke-width 속성 변경
    result = result.replace(
      /stroke-width="[^"]*"/g,
      `stroke-width="${strokeWidth}"`,
    );
    result = result.replace(
      /stroke-width='[^']*'/g,
      `stroke-width="${strokeWidth}"`,
    );

    // stroke-width 속성이 없는 경우 svg 태그에 추가
    if (!result.includes('stroke-width=')) {
      result = result.replace(/<svg/, `<svg stroke-width="${strokeWidth}"`);
    }

    return result;
  }

  /**
   * ViewBox 조정
   */
  private adjustViewBox(svgString: string, viewBox: string): string {
    // "0-0-24-24" → "0 0 24 24" 형식으로 변환
    const formattedViewBox = viewBox.replace(/-/g, ' ');

    // 기존 viewBox 속성 변경
    let result = svgString.replace(
      /viewBox="[^"]*"/g,
      `viewBox="${formattedViewBox}"`,
    );
    result = result.replace(
      /viewBox='[^']*'/g,
      `viewBox="${formattedViewBox}"`,
    );

    // viewBox 속성이 없는 경우 svg 태그에 추가
    if (!result.includes('viewBox=')) {
      result = result.replace(/<svg/, `<svg viewBox="${formattedViewBox}"`);
    }

    return result;
  }

  /**
   * SVG 크기 조정
   */
  private resizeSVG(svgString: string, transform: IconTransformParams): string {
    let result = svgString;

    // size가 있으면 width와 height 모두 설정
    if (transform.size) {
      result = result.replace(/width="[^"]*"/g, `width="${transform.size}"`);
      result = result.replace(/width='[^']*'/g, `width="${transform.size}"`);
      result = result.replace(/height="[^"]*"/g, `height="${transform.size}"`);
      result = result.replace(/height='[^']*'/g, `height="${transform.size}"`);

      if (!result.includes('width=')) {
        result = result.replace(/<svg/, `<svg width="${transform.size}"`);
      }
      if (!result.includes('height=')) {
        result = result.replace(/<svg/, `<svg height="${transform.size}"`);
      }
    } else {
      // width만 설정
      if (transform.width) {
        result = result.replace(/width="[^"]*"/g, `width="${transform.width}"`);
        result = result.replace(/width='[^']*'/g, `width="${transform.width}"`);

        if (!result.includes('width=')) {
          result = result.replace(/<svg/, `<svg width="${transform.width}"`);
        }
      }

      // height만 설정
      if (transform.height) {
        result = result.replace(
          /height="[^"]*"/g,
          `height="${transform.height}"`,
        );
        result = result.replace(
          /height='[^']*'/g,
          `height="${transform.height}"`,
        );

        if (!result.includes('height=')) {
          result = result.replace(/<svg/, `<svg height="${transform.height}"`);
        }
      }
    }

    return result;
  }

  /**
   * SVG 최적화 (SVGO)
   */
  private optimizeSVG(
    svgString: string,
    transform: IconTransformParams,
  ): string {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const config = {
      plugins: [
        {
          name: 'preset-default',
          params: {
            overrides: {
              // ViewBox 유지
              removeViewBox: false,
              // 메타데이터 제거 옵션
              removeTitle: transform.removeMetadata ?? false,
              removeDesc: transform.removeMetadata ?? false,
            },
          },
        },
      ],
      // minify 옵션에 따라 공백 제거
      js2svg: {
        pretty: !(transform.minify ?? false),
        indent: 2,
      },
    } as any; // SVGO v4 타입 정의 우회

    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const result = optimize(svgString, config);
    return result.data;
  }

  /**
   * 포맷 변환 (SVG → PNG/WebP/AVIF/DataURI)
   */
  private async convertToFormat(
    svgString: string,
    transform: IconTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    // SVG 버퍼 생성
    const svgBuffer = Buffer.from(svgString, 'utf-8');

    // Sharp로 래스터 변환
    let sharpInstance = sharp(svgBuffer);

    // 크기 조정
    const width = transform.size || transform.width;
    const height = transform.size || transform.height;
    const dpr = transform.dpr || 1;

    if (width || height) {
      sharpInstance = sharpInstance.resize({
        width: width ? Math.round(width * dpr) : undefined,
        height: height ? Math.round(height * dpr) : undefined,
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      });
    }

    // 포맷 변환
    let resultBuffer: Buffer;
    let contentType: string;

    switch (transform.format) {
      case 'png':
        resultBuffer = await sharpInstance
          .png({ quality: transform.quality || 100 })
          .toBuffer();
        contentType = 'image/png';
        break;

      case 'webp':
        resultBuffer = await sharpInstance
          .webp({ quality: transform.quality || 85 })
          .toBuffer();
        contentType = 'image/webp';
        break;

      case 'avif':
        resultBuffer = await sharpInstance
          .avif({ quality: transform.quality || 80 })
          .toBuffer();
        contentType = 'image/avif';
        break;

      case 'datauri': {
        // Data URI 생성 (기본 PNG)
        resultBuffer = await sharpInstance
          .png({ quality: transform.quality || 100 })
          .toBuffer();
        const base64 = resultBuffer.toString('base64');
        const dataUri = `data:image/png;base64,${base64}`;
        return {
          buffer: Buffer.from(dataUri, 'utf-8'),
          contentType: 'text/plain',
        };
      }

      default:
        throw new Error(`지원하지 않는 포맷입니다: ${transform.format}`);
    }

    this.logger.log('래스터 변환 완료', {
      context: 'IconService.convertToFormat',
      format: transform.format,
      size: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
    });

    return { buffer: resultBuffer, contentType };
  }
}

import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type {
  ProcessingResult,
  ResourceProcessingContext,
  TierDecision,
} from '@/common/types/resource-processing.types';
import {
  buildContentDisposition,
  extractFilenameFromKey,
  getExtensionFromContentType,
} from '@/common/utils/content-disposition.util';
import { Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { Readable } from 'stream';
import type { ITierStrategy } from './tier-strategy.interface';

/**
 * 스트리밍 변환 파라미터 타입
 */
interface StreamableParams {
  width?: number;
  height?: number;
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside';
  dpr?: number;
  quality?: number;
  format?: string;
  rotation?: number;
  blur?: number;
  grayscale?: boolean;
  flip?: boolean;
  flop?: boolean;
  loop?: number;
  delay?: number;
  disposition?: 'inline' | 'attachment';
}

/**
 * Tier 2-A: STREAMING-TRANSFORM 전략
 * 대용량 파일에 대해 스트리밍 기반 Sharp 변환 수행
 *
 * Sharp 스트리밍 파이프라인:
 * S3 Stream → Sharp Transform → HTTP Response
 *
 * @remarks
 * - 스트리밍 가능한 변환만 적용 (format, quality, resize, blur 등)
 * - 버퍼 필수 변환(extract, colors, dither 등)은 이미 분류 단계에서 제외됨
 * - Content-Length를 알 수 없으므로 chunked transfer encoding 사용
 */
@Injectable()
export class StreamingTransformTierStrategy implements ITierStrategy {
  private readonly logger = new Logger(StreamingTransformTierStrategy.name);

  canHandle(decision: TierDecision): boolean {
    return decision.tier === 'streaming-transform';
  }

  async execute(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult> {
    const {
      response: res,
      storageType,
      filePath,
      timer,
      transformParams,
      tierDecision,
    } = context;

    const streamableParams = (tierDecision?.streamableParams ||
      transformParams) as StreamableParams;
    const ignoredParams = tierDecision?.ignoredParams;

    this.logger.log('대용량 파일 스트리밍 변환 시작', {
      context: 'StreamingTransformTierStrategy.execute',
      filePath,
      streamableParams: Object.keys(streamableParams),
      ignoredParams: ignoredParams ? Object.keys(ignoredParams) : [],
    });

    try {
      // S3에서 원본 스트림 가져오기
      const { stream, contentType } =
        await resourceService.getOriginalResourceStream(storageType, filePath);

      // Sharp 스트리밍 변환 파이프라인 구성
      const sharpPipeline = this.buildSharpPipeline(
        streamableParams,
        contentType,
      );

      // 출력 Content-Type 결정
      const outputContentType = this.determineOutputContentType(
        streamableParams.format,
        contentType,
      );

      // 응답 헤더 설정
      const extension = getExtensionFromContentType(outputContentType);
      const filename = extractFilenameFromKey(filePath, extension);
      const contentDisposition = buildContentDisposition(
        filename,
        streamableParams.disposition,
      );

      res.header('Content-Disposition', contentDisposition);
      res.header('Content-Type', outputContentType);
      res.header('Cache-Control', 'public, max-age=31536000, immutable');
      res.header('X-Transform-Strategy', 'streaming-transform');
      res.header(
        'X-Transform-Reason',
        tierDecision?.reason || 'large-file-streaming-transform',
      );

      // 일부 변환이 무시된 경우 헤더로 알림
      if (ignoredParams && Object.keys(ignoredParams).length > 0) {
        res.header(
          'X-Transform-Ignored-Params',
          Object.keys(ignoredParams).join(','),
        );
      }

      // Note: 스트리밍 변환 시 Content-Length를 알 수 없음
      // Transfer-Encoding: chunked가 자동 적용됨

      const duration = timer.getDuration();
      this.logger.log('스트리밍 변환 파이프라인 시작', {
        context: 'StreamingTransformTierStrategy.execute',
        outputContentType,
        duration: `${duration}ms`,
      });

      // ReadableStream을 Node.js Readable로 변환
      const nodeStream = this.toNodeReadable(stream);

      // 스트리밍 파이프라인 실행
      const transformedStream = nodeStream.pipe(sharpPipeline);

      // 에러 핸들링
      transformedStream.on('error', (error) => {
        this.logger.error('Sharp 파이프라인 에러', {
          context: 'StreamingTransformTierStrategy.execute',
          error: error.message,
        });
      });

      res.send(transformedStream);

      return { success: true, sent: true };
    } catch (error) {
      this.logger.error('스트리밍 변환 실패', {
        context: 'StreamingTransformTierStrategy.execute',
        error: error instanceof Error ? error.message : String(error),
        filePath,
      });

      throw error;
    }
  }

  /**
   * ReadableStream (Web API)을 Node.js Readable로 변환
   */
  private toNodeReadable(webStream: ReadableStream): Readable {
    // AWS SDK v3는 이미 Node.js Readable을 반환하는 경우가 많음
    if (webStream instanceof Readable) {
      return webStream;
    }

    // Web ReadableStream인 경우 변환
    const reader = webStream.getReader();
    return new Readable({
      read() {
        reader
          .read()
          .then((result) => {
            if (result.done) {
              this.push(null);
            } else {
              this.push(Buffer.from(result.value as Uint8Array));
            }
          })
          .catch((error: unknown) => {
            this.destroy(error as Error);
          });
      },
    });
  }

  /**
   * Sharp 스트리밍 파이프라인 구성
   */
  private buildSharpPipeline(
    params: StreamableParams,
    originalContentType: string,
  ): sharp.Sharp {
    // 스트리밍 모드에서는 animated: true를 사용하지 않음
    // animated: true는 모든 프레임을 메모리에 로드하므로 대용량 GIF에서 픽셀 제한 초과
    // 대용량 GIF 애니메이션 변환은 Buffering Tier(50MB 미만)에서만 지원

    // failOnError: false로 스트리밍 중 일부 에러 허용
    let pipeline = sharp({
      failOnError: false,
    });

    // 리사이즈 적용
    if (params.width || params.height) {
      const resizeOptions: sharp.ResizeOptions = {};
      if (params.width) resizeOptions.width = params.width;
      if (params.height) resizeOptions.height = params.height;
      if (params.fit) resizeOptions.fit = params.fit;

      // DPR 적용
      if (params.dpr && params.dpr !== 1) {
        if (resizeOptions.width) {
          resizeOptions.width = Math.round(resizeOptions.width * params.dpr);
        }
        if (resizeOptions.height) {
          resizeOptions.height = Math.round(resizeOptions.height * params.dpr);
        }
      }

      pipeline = pipeline.resize(resizeOptions);
    }

    // 회전 적용
    if (params.rotation) {
      pipeline = pipeline.rotate(params.rotation);
    }

    // 뒤집기 적용
    if (params.flip) {
      pipeline = pipeline.flip();
    }
    if (params.flop) {
      pipeline = pipeline.flop();
    }

    // 블러 적용
    if (params.blur && params.blur > 0) {
      pipeline = pipeline.blur(params.blur);
    }

    // 그레이스케일 적용
    if (params.grayscale) {
      pipeline = pipeline.grayscale();
    }

    // 출력 포맷 적용
    pipeline = this.applyOutputFormat(pipeline, params, originalContentType);

    return pipeline;
  }

  /**
   * 출력 포맷 적용
   */
  private applyOutputFormat(
    pipeline: sharp.Sharp,
    params: StreamableParams,
    originalContentType: string,
  ): sharp.Sharp {
    const format = params.format;
    const quality = params.quality;

    switch (format) {
      case 'jpeg':
      case 'jpg':
        return pipeline.jpeg({ quality: quality || 80, progressive: true });
      case 'png':
        return pipeline.png({ compressionLevel: 6, progressive: true });
      case 'webp': {
        // 스트리밍 모드에서는 애니메이션 옵션 미적용
        // 대용량 GIF 애니메이션 변환은 Buffering Tier에서만 지원
        return pipeline.webp({
          quality: quality || 85,
          effort: 4,
        });
      }
      case 'avif':
        return pipeline.avif({ quality: quality || 60, effort: 4 });
      case 'gif':
        return pipeline.gif({
          effort: 7,
          loop: params.loop ?? 0,
          delay: params.delay,
        });
      default:
        // 포맷 변환 없음 - 원본 포맷에 따라 품질만 조정
        if (quality) {
          return this.applyQualityOnly(pipeline, originalContentType, quality);
        }
        return pipeline;
    }
  }

  /**
   * 포맷 변환 없이 품질만 적용
   */
  private applyQualityOnly(
    pipeline: sharp.Sharp,
    contentType: string,
    quality: number,
  ): sharp.Sharp {
    if (contentType.includes('jpeg') || contentType.includes('jpg')) {
      return pipeline.jpeg({ quality, progressive: true });
    }
    if (contentType.includes('webp')) {
      return pipeline.webp({ quality });
    }
    if (contentType.includes('avif')) {
      return pipeline.avif({ quality });
    }
    if (contentType.includes('png')) {
      return pipeline.png({
        compressionLevel: Math.round((100 - quality) / 11),
      });
    }
    return pipeline;
  }

  /**
   * 출력 Content-Type 결정
   */
  private determineOutputContentType(
    format: string | undefined,
    originalContentType: string,
  ): string {
    switch (format) {
      case 'jpeg':
      case 'jpg':
        return 'image/jpeg';
      case 'png':
        return 'image/png';
      case 'webp':
        return 'image/webp';
      case 'avif':
        return 'image/avif';
      case 'gif':
        return 'image/gif';
      default:
        return originalContentType;
    }
  }
}

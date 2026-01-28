import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import { ErrorHandlerService } from '@/common/services/error-handler';
import type {
  ProcessingResult,
  ResourceProcessingContext,
  TierDecision,
} from '@/common/types/resource-processing.types';
import { extractFilenameFromKey } from '@/common/utils/content-disposition.util';
import {
  executeFFmpegStream,
  getGifToVideoStreamArgs,
} from '@/common/utils/ffmpeg.util';
import type { ImageTransformParams } from '@/libs/types/image-transform.types';
import { Injectable, Logger } from '@nestjs/common';
import type { Readable } from 'stream';
import type { ITierStrategy } from './tier-strategy.interface';

/**
 * Tier 2-B: FFmpeg 스트리밍 전략
 * 대용량 GIF/WebP → 비디오(MP4/WebM) 변환을 FFmpeg 파이프 스트리밍으로 처리
 *
 * FFmpeg 스트리밍 파이프라인:
 * S3 Buffer → FFmpeg stdin → FFmpeg Process → stdout → HTTP Response
 *
 * @remarks
 * - MP4: Fragmented MP4 (fMP4)로 스트리밍 출력
 * - WebM: 기본적으로 스트리밍 지원
 * - 변환 결과를 점진적으로 클라이언트에 전송
 * - ImageService 의존성 제거로 순환 참조 방지
 */
@Injectable()
export class FFmpegStreamingTierStrategy implements ITierStrategy {
  private readonly logger = new Logger(FFmpegStreamingTierStrategy.name);

  constructor(private readonly errorHandler: ErrorHandlerService) {}

  canHandle(decision: TierDecision): boolean {
    return decision.tier === 'streaming-ffmpeg';
  }

  async execute(
    context: ResourceProcessingContext,
    resourceService: IResourceService,
  ): Promise<ProcessingResult> {
    const {
      request,
      response: res,
      storageType,
      filePath,
      transformParams,
      timer,
      tierDecision,
    } = context;

    const params = transformParams as ImageTransformParams;
    const targetFormat = params.format as 'mp4' | 'webm';

    this.logger.log('FFmpeg 스트리밍 변환 시작', {
      context: 'FFmpegStreamingTierStrategy.execute',
      filePath,
      targetFormat,
      fileSize: tierDecision?.fileSize
        ? `${(tierDecision.fileSize / 1024 / 1024).toFixed(2)}MB`
        : 'unknown',
    });

    try {
      // 1. S3에서 원본 리소스 스트림으로 가져오기 (진정한 스트리밍)
      const originalStream = await resourceService.getOriginalResourceStream(
        storageType,
        filePath,
      );

      // 2. FFmpeg 스트리밍 변환 (S3 Stream → FFmpeg → Client)
      this.logger.log('FFmpeg 스트리밍 파이프라인 준비', {
        context: 'FFmpegStreamingTierStrategy.execute',
        contentType: originalStream.contentType,
        contentLength: originalStream.contentLength
          ? `${(originalStream.contentLength / 1024 / 1024).toFixed(2)}MB`
          : 'unknown',
        targetFormat,
      });

      const ffmpegArgs = getGifToVideoStreamArgs({
        format: targetFormat,
        width: params.width,
        height: params.height,
        quality: params.quality,
        streaming: true,
      });

      const contentType = targetFormat === 'mp4' ? 'video/mp4' : 'video/webm';

      // S3 스트림을 FFmpeg stdin에 직접 파이프 (버퍼링 없음!)
      // AWS SDK v3는 Node.js 환경에서 IncomingMessage (Readable)를 반환
      // 타입 정의는 ReadableStream이지만 실제로는 Node.js Readable
      const { stream, done } = executeFFmpegStream({
        input: originalStream.stream as unknown as Readable,
        outputFormat: targetFormat,
        args: ffmpegArgs,
        contentType,
      });

      // 3. 응답 헤더 설정 (raw response 사용 시 직접 writeHead 호출)
      const extension = targetFormat;
      const filename = extractFilenameFromKey(filePath, extension);

      // 비디오는 브라우저에서 바로 재생되도록 inline 사용
      // params.disposition이 있으면 attachment로 다운로드
      const dispositionType = params.disposition ? 'attachment' : 'inline';
      const contentDisposition = `${dispositionType}; filename="${filename}"`;

      const startDuration = timer.getDuration();
      this.logger.log('FFmpeg 스트리밍 파이프라인 시작', {
        context: 'FFmpegStreamingTierStrategy.execute',
        contentType,
        filename,
        dispositionType,
        startDuration: `${startDuration}ms`,
      });

      // 4. Fastify raw response로 스트림 파이프
      // res.header()는 res.raw에 적용되지 않으므로 writeHead() 사용
      return new Promise<ProcessingResult>((resolve) => {
        // HTTP 헤더 직접 설정
        res.raw.writeHead(200, {
          'Content-Type': contentType,
          'Content-Disposition': contentDisposition,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Transform-Strategy': 'streaming-ffmpeg',
          'X-Transform-Reason':
            tierDecision?.reason || 'large-gif-video-streaming',
          'Transfer-Encoding': 'chunked',
        });

        stream.pipe(res.raw);

        stream.on('end', () => {
          const totalDuration = timer.getDuration();
          this.logger.log('FFmpeg 스트리밍 변환 완료', {
            context: 'FFmpegStreamingTierStrategy.execute',
            filePath,
            targetFormat,
            totalDuration: `${totalDuration}ms`,
          });
          resolve({ success: true, sent: true });
        });

        stream.on('error', (error) => {
          this.logger.error('FFmpeg 스트리밍 에러', {
            context: 'FFmpegStreamingTierStrategy.execute',
            error: error instanceof Error ? error.message : String(error),
            filePath,
          });
          res.raw.end();
          resolve({ success: false, sent: true });
        });

        // FFmpeg 프로세스 에러 핸들링
        done.catch((error) => {
          this.logger.error('FFmpeg 프로세스 에러', {
            context: 'FFmpegStreamingTierStrategy.execute',
            error: error instanceof Error ? error.message : String(error),
            filePath,
          });
        });
      });
    } catch (error) {
      this.logger.error('FFmpeg 스트리밍 변환 실패', {
        context: 'FFmpegStreamingTierStrategy.execute',
        error: error instanceof Error ? error.message : String(error),
        filePath,
      });

      // Sentry에 에러 보고
      this.errorHandler.captureException(error, {
        component: 'ffmpeg-streaming',
        errorType: 'streaming-error',
        extra: {
          uri: request.url,
          totalDuration: timer.getDuration(),
        },
      });

      throw error;
    }
  }
}

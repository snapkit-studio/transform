import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import {
  executeFFmpeg,
  getVideoFormatArgs,
  getThumbnailArgs,
  getPreviewArgs,
  getMemoryEfficientFFmpegArgs,
  getVideoScaleArgs,
  getVideoCropArgs,
  getVideoFlipArgs,
  getVideoTransposeArgs,
  getVideoFPSArgs,
} from '@/common/utils/ffmpeg.util';
import { VideoTransformParams } from './types/video-transform.types';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type {
  StreamingResponse,
  BufferResponse,
} from '@/common/types/resource-processing.types';

/**
 * Video Service (Shallow Features)
 * 비디오 파일 처리 서비스
 *
 * v2.0 변경사항:
 * - DEEP → SHALLOW: 필수 기능만 제공
 * - 지원 기능: 썸네일, 프리뷰, 간단한 트랜스코딩
 */
@Injectable()
export class VideoService implements IResourceService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
    private readonly streamingService: ResourceStreamingService,
  ) {}

  /**
   * 원본 비디오 파일 가져오기
   * IResourceService 인터페이스 구현
   * @param storageType 스토리지 타입
   * @param videoKey S3 객체 키
   */
  async getOriginalResource(
    storageType: string,
    videoKey: string,
  ): Promise<BufferResponse | null> {
    return this.getOriginalVideo(storageType, videoKey);
  }

  /**
   * 원본 비디오 파일 가져오기 (레거시 호환)
   * @param storageType 스토리지 타입
   * @param videoKey S3 객체 키
   */
  async getOriginalVideo(
    storageType: string,
    videoKey: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // storageType에 따라 동적으로 자격증명 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, videoKey);

      // S3에서 파일 다운로드 (동적 자격증명 사용)
      const videoObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      if (!videoObject.Body) {
        throw new Error(`비디오를 찾을 수 없습니다: ${videoKey}`);
      }

      let videoBuffer: Buffer;

      // Body가 Buffer인 경우
      if (videoObject.Body instanceof Buffer) {
        videoBuffer = videoObject.Body;
      } else {
        // ReadableStream을 Buffer로 변환
        const chunks: Buffer[] = [];
        for await (const chunk of videoObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        videoBuffer = Buffer.concat(chunks);
      }

      // ContentType이 없는 경우 파일 확장자로 추정
      let contentType = videoObject.ContentType;
      if (!contentType) {
        const extension = videoKey.split('.').pop()?.toLowerCase();
        contentType = this.getContentTypeFromExtension(extension || 'mp4');
      }

      this.logger.log('원본 비디오 로드 완료', {
        context: 'VideoService.getOriginalVideo',
        videoKey,
        size: `${(videoBuffer.length / 1024 / 1024).toFixed(2)}MB`,
      });

      return {
        buffer: videoBuffer,
        contentType,
      };
    } catch (error) {
      this.logger.logError(
        'VideoService.getOriginalVideo',
        '비디오 로드 실패',
        error as Error,
        {
          videoKey,
        },
      );
      return null;
    }
  }

  /**
   * 스트리밍 방식으로 원본 비디오 가져오기
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async getOriginalResourceStream(
    storageType: string,
    videoKey: string,
  ): Promise<StreamingResponse> {
    return this.streamingService.getResourceStream(
      'video',
      storageType,
      videoKey,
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
    videoKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    return this.streamingService.generatePresignedUrl(
      storageType,
      videoKey,
      expiresIn,
    );
  }

  /**
   * 비디오 변환 처리
   * IResourceService 인터페이스 구현
   */
  async transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
  ): Promise<BufferResponse> {
    return this.transformVideo(
      originalBuffer,
      transformParams as VideoTransformParams,
    );
  }

  /**
   * 비디오 변환 처리 (레거시 호환)
   * @param originalBuffer 원본 비디오 버퍼
   * @param transform 변환 파라미터
   */
  async transformVideo(
    originalBuffer: Buffer,
    transform: VideoTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    try {
      // 1. 썸네일/포스터 추출
      if (transform.thumbnail !== undefined) {
        const time =
          typeof transform.thumbnail === 'number' ? transform.thumbnail : 0;

        const result = await executeFFmpeg({
          input: originalBuffer,
          outputFormat: 'jpg',
          args: getThumbnailArgs(time),
        });

        this.logger.log('썸네일 생성 완료', {
          context: 'VideoService.transformVideo',
          time,
          outputSize: `${(result.buffer.length / 1024).toFixed(2)}KB`,
        });

        return {
          buffer: result.buffer,
          contentType: 'image/jpeg',
        };
      }

      // 2. 애니메이션 프리뷰 생성
      if (transform.preview !== undefined) {
        const duration =
          typeof transform.preview === 'number' ? transform.preview : 3;

        // 범위 제한 (1-10초)
        const limitedDuration = Math.max(1, Math.min(duration, 10));

        const result = await executeFFmpeg({
          input: originalBuffer,
          outputFormat: 'mp4',
          args: [
            ...getMemoryEfficientFFmpegArgs(),
            ...getPreviewArgs(limitedDuration),
          ],
        });

        this.logger.log('프리뷰 생성 완료', {
          context: 'VideoService.transformVideo',
          duration: limitedDuration,
          outputSize: `${(result.buffer.length / 1024 / 1024).toFixed(2)}MB`,
        });

        return {
          buffer: result.buffer,
          contentType: 'video/mp4',
        };
      }

      // 3. 포맷 변환 및 기본 변환 (Phase 1)
      const hasBasicTransform =
        transform.width ||
        transform.height ||
        transform.crop ||
        transform.flip ||
        transform.rotate ||
        transform.fps;

      if (transform.format || hasBasicTransform) {
        // GIF 변환은 별도 로직 필요 (2-pass 인코딩)
        if (transform.format === 'gif') {
          // TODO: GIF 변환 로직 구현
          // 현재는 지원하지 않으므로 에러 반환
          throw new Error('GIF 변환은 아직 구현되지 않았습니다');
        }

        // FFmpeg args 조립
        const args: string[] = [...getMemoryEfficientFFmpegArgs()];

        // 포맷 변환 args (mp4 또는 webm)
        if (transform.format) {
          args.push(...getVideoFormatArgs(transform.format));
        } else {
          // 기본 변환만 있는 경우 mp4로 인코딩
          args.push(...getVideoFormatArgs('mp4'));
        }

        // 기본 변환 필터들을 -vf로 결합
        const videoFilters: string[] = [];

        // 1. 리사이징
        if (transform.width || transform.height) {
          const scaleArgs = getVideoScaleArgs(
            transform.width,
            transform.height,
          );
          if (scaleArgs.length > 0) {
            // -vf "scale=..." 형식에서 "scale=..." 부분만 추출
            videoFilters.push(scaleArgs[1]);
          }
        }

        // 2. 크롭
        if (transform.crop) {
          const cropArgs = getVideoCropArgs(
            transform.crop.w,
            transform.crop.h,
            transform.crop.x,
            transform.crop.y,
          );
          if (cropArgs.length > 0) {
            videoFilters.push(cropArgs[1]);
          }
        }

        // 3. 플립
        if (transform.flip) {
          const flipArgs = getVideoFlipArgs(transform.flip);
          if (flipArgs.length > 0) {
            videoFilters.push(flipArgs[1]);
          }
        }

        // 4. 회전
        if (transform.rotate) {
          const transposeArgs = getVideoTransposeArgs(transform.rotate);
          if (transposeArgs.length > 0) {
            videoFilters.push(transposeArgs[1]);
          }
        }

        // 5. FPS (프레임레이트)
        if (transform.fps) {
          const fpsArgs = getVideoFPSArgs(transform.fps);
          if (fpsArgs.length > 0) {
            videoFilters.push(fpsArgs[1]);
          }
        }

        // 비디오 필터가 있으면 -vf로 결합
        if (videoFilters.length > 0) {
          args.push('-vf', videoFilters.join(','));
        }

        const outputFormat = transform.format || 'mp4';

        const result = await executeFFmpeg({
          input: originalBuffer,
          outputFormat,
          args,
        });

        this.logger.log('비디오 변환 완료', {
          context: 'VideoService.transformVideo',
          format: outputFormat,
          transforms: {
            scale: !!transform.width || !!transform.height,
            crop: !!transform.crop,
            flip: !!transform.flip,
            rotate: !!transform.rotate,
            fps: !!transform.fps,
          },
          outputSize: `${(result.buffer.length / 1024 / 1024).toFixed(2)}MB`,
        });

        return {
          buffer: result.buffer,
          contentType: this.getContentTypeFromExtension(outputFormat),
        };
      }

      // 변환 파라미터 없음: 원본 반환
      return {
        buffer: originalBuffer,
        contentType: 'video/mp4',
      };
    } catch (error) {
      this.logger.logError(
        'VideoService.transformVideo',
        '비디오 변환 실패',
        error as Error,
        { transform },
      );
      throw error;
    }
  }

  /**
   * 파일 확장자에서 Content-Type 추정 (Shallow Features)
   */
  private getContentTypeFromExtension(extension: string): string {
    const mimeTypes: Record<string, string> = {
      mp4: 'video/mp4',
      webm: 'video/webm',
      jpg: 'image/jpeg',
    };

    return mimeTypes[extension] || 'video/mp4';
  }
}

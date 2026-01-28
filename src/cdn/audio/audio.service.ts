import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import {
  executeFFmpeg,
  getAudioFormatArgs,
  getAudioBitrateArgs,
  getAudioSampleRateArgs,
  getTimeControlArgs,
} from '@/common/utils/ffmpeg.util';
import {
  AudioTransformParams,
  hasAudioTransform,
} from './types/audio-transform.types';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type {
  StreamingResponse,
  BufferResponse,
} from '@/common/types/resource-processing.types';

/**
 * Audio Service
 * 오디오 파일 처리 서비스
 *
 * Stage 2: FFmpeg 통합 완료
 * - 비트레이트 변환
 * - 포맷 변환 (mp3, wav, ogg, aac)
 * - 샘플레이트 조정
 * - 채널 믹싱
 */
@Injectable()
export class AudioService implements IResourceService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
    private readonly streamingService: ResourceStreamingService,
  ) {}

  /**
   * 원본 오디오 파일 가져오기
   * IResourceService 인터페이스 구현
   * @param storageType 스토리지 타입
   * @param audioKey S3 객체 키
   */
  async getOriginalResource(
    storageType: string,
    audioKey: string,
  ): Promise<BufferResponse | null> {
    return this.getOriginalAudio(storageType, audioKey);
  }

  /**
   * 원본 오디오 파일 가져오기 (레거시 호환)
   * @param storageType 스토리지 타입
   * @param audioKey S3 객체 키
   */
  async getOriginalAudio(
    storageType: string,
    audioKey: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, audioKey);

      // S3에서 파일 다운로드 (동적 자격증명 사용)
      const audioObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      if (!audioObject.Body) {
        throw new Error(`오디오를 찾을 수 없습니다: ${audioKey}`);
      }

      let audioBuffer: Buffer;

      if (audioObject.Body instanceof Buffer) {
        audioBuffer = audioObject.Body;
      } else {
        const chunks: Buffer[] = [];
        for await (const chunk of audioObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        audioBuffer = Buffer.concat(chunks);
      }

      let contentType = audioObject.ContentType;
      if (!contentType) {
        const extension = audioKey.split('.').pop()?.toLowerCase();
        contentType = this.getContentTypeFromExtension(extension || 'mp3');
      }

      this.logger.log('원본 오디오 로드 완료', {
        context: 'AudioService.getOriginalAudio',
        storageType,
        audioKey,
        size: `${(audioBuffer.length / 1024).toFixed(2)}KB`,
      });

      return {
        buffer: audioBuffer,
        contentType,
      };
    } catch (error) {
      this.logger.logError(
        'AudioService.getOriginalAudio',
        '오디오 로드 실패',
        error as Error,
        {
          storageType,
          audioKey,
        },
      );
      return null;
    }
  }

  /**
   * 스트리밍 방식으로 원본 오디오 가져오기
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async getOriginalResourceStream(
    storageType: string,
    audioKey: string,
  ): Promise<StreamingResponse> {
    return this.streamingService.getResourceStream(
      'audio',
      storageType,
      audioKey,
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
    audioKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    return this.streamingService.generatePresignedUrl(
      storageType,
      audioKey,
      expiresIn,
    );
  }

  /**
   * 오디오 변환 처리
   * IResourceService 인터페이스 구현
   */
  async transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
  ): Promise<BufferResponse> {
    return this.transformAudio(
      originalBuffer,
      transformParams as AudioTransformParams,
    );
  }

  /**
   * 오디오 변환 처리 (레거시 호환)
   * @param originalBuffer 원본 오디오 버퍼
   * @param transform 변환 파라미터
   */
  async transformAudio(
    originalBuffer: Buffer,
    transform: AudioTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    try {
      // 변환 파라미터가 없으면 원본 반환
      if (!hasAudioTransform(transform)) {
        return {
          buffer: originalBuffer,
          contentType: 'audio/mpeg',
        };
      }

      // FFmpeg 변환 args 구성
      const args: string[] = [];

      // 0. 시간 제어 (Phase 2)
      if (
        transform.start !== undefined ||
        transform.end !== undefined ||
        transform.duration !== undefined
      ) {
        const timeArgs = getTimeControlArgs(
          transform.start,
          transform.end,
          transform.duration,
        );
        args.push(...timeArgs);
      }

      // 1. 비트레이트 변환
      if (transform.bitrate) {
        args.push(...getAudioBitrateArgs(transform.bitrate));
      }

      // 2. 샘플레이트 변환
      if (transform.sampleRate) {
        args.push(...getAudioSampleRateArgs(transform.sampleRate));
      }

      // 3. 채널 믹싱
      if (transform.channels) {
        args.push('-ac', transform.channels.toString());
      }

      // 4. 품질 설정
      if (transform.quality !== undefined) {
        args.push('-q:a', transform.quality.toString());
      }

      // 5. 오디오 효과 (Phase 2)
      const audioFilters: string[] = [];

      if (transform.normalize) {
        audioFilters.push('loudnorm');
      }

      if (transform.fade && transform.fade > 0) {
        audioFilters.push(
          `afade=t=in:st=0:d=${transform.fade}`,
          `afade=t=out:st=${transform.fade}:d=${transform.fade}`,
        );
      }

      if (audioFilters.length > 0) {
        args.push('-af', audioFilters.join(','));
      }

      // 6. 포맷 변환
      const outputFormat = transform.format || 'mp3';
      args.push(...getAudioFormatArgs(outputFormat));

      // FFmpeg 실행
      const result = await executeFFmpeg({
        input: originalBuffer,
        outputFormat,
        args,
      });

      this.logger.log('오디오 변환 완료', {
        context: 'AudioService.transformAudio',
        transform,
        outputSize: `${(result.buffer.length / 1024).toFixed(2)}KB`,
      });

      return {
        buffer: result.buffer,
        contentType: this.getContentTypeFromExtension(result.format),
      };
    } catch (error) {
      this.logger.logError(
        'AudioService.transformAudio',
        '오디오 변환 실패',
        error as Error,
        { transform },
      );
      throw error;
    }
  }

  private getContentTypeFromExtension(extension: string): string {
    const mimeTypes: Record<string, string> = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
      aac: 'audio/aac',
      flac: 'audio/flac',
      m4a: 'audio/mp4',
      wma: 'audio/x-ms-wma',
      opus: 'audio/opus',
    };
    return mimeTypes[extension] || 'audio/mpeg';
  }
}

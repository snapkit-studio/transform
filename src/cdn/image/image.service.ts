import { IResourceService } from '@/common/interfaces/resource-service.interface';
import { PathResolverService } from '@/common/services/path-resolver';
import { BaseTransformResult } from '@/common/transform/transform.types';
import type {
  BufferResponse,
  StreamingResponse,
} from '@/common/types/resource-processing.types';
import { classifySharpError } from '@/common/utils/error-classifier.util';
import {
  executeFFmpeg,
  executeFFmpegStream,
  getGifToVideoArgs,
  getGifToVideoStreamArgs,
  getImageToWebpArgs,
  type FFmpegStreamResult,
} from '@/common/utils/ffmpeg.util';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { IMAGE_FORMAT_CONFIG } from '@/config/image-format.config';
import { RESOURCE_LIMITS } from '@/config/resource-limits.config';
import { SHARP_CACHE_CONFIG } from '@/config/sharp-cache.config';
import { CloudfrontService } from '@/infrastructure/aws/cloudfront.service';
import { S3Service } from '@/infrastructure/aws/s3.service';
import {
  ImageTransformParams,
  ImageTransformResult,
} from '@/libs/types/image-transform.types';
import { LoggerService } from '@/logger/logger.service';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FastifyRequest } from 'fastify';
import sharp from 'sharp';
import {
  convertPercentToPixels,
  validateExtractPercent,
} from './libs/transforms/extract-percent';
import { calculateDprDimension } from './libs/utils/dpr-calculation.util';
import { calculateDynamicEffort } from './libs/utils/format-effort.util';

@Injectable()
export class ImageService implements IResourceService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly cloudfrontService: CloudfrontService,
    private readonly pathResolver: PathResolverService,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {
    /**
     * Sharp 메모리 캐시 최적화
     *
     * ## 이전 방식 (cache(false))
     * - 메모리: 0MB (안전)
     * - 성능: 모든 요청마다 디코딩 (느림)
     * - 동시 처리: 1개 (순차 처리)
     *
     * ## 현재 방식 (제한된 캐싱)
     * - 메모리: 최대 50MB (제한적 사용)
     * - 성능: 반복 요청 시 디코딩 생략 (20-30% 빠름)
     * - 동시 처리: CPU 코어의 절반 (병렬 처리)
     *
     * ## 캐시 히트 시나리오
     *
     * **시나리오 1: 동일 이미지 반복 요청**
     * ```
     * 요청 1: test.jpg?w=800 → 디코딩(400ms) + 처리(100ms) = 500ms
     * 요청 2: test.jpg?w=800 → 캐시 히트! + 처리(100ms) = 100ms ✨
     * 요청 3: test.jpg?w=800 → 캐시 히트! + 처리(100ms) = 100ms ✨
     * ```
     *
     * **시나리오 2: 다른 변환 파라미터**
     * ```
     * 요청 1: test.jpg?w=800  → 디코딩 → 캐시 저장
     * 요청 2: test.jpg?w=1200 → 캐시 히트! (동일 원본, 디코딩 생략)
     * ```
     *
     * **시나리오 3: 100개 다른 이미지 (각 1번 요청)**
     * - 캐시 효과 없음 (각 이미지 1번만 요청)
     * - 하지만 50MB 메모리 사용
     * - 적합한 경우: 핫 이미지가 있는 경우 (썸네일 등)
     *
     * @see SHARP_CACHE_CONFIG in src/config/sharp-cache.config.ts
     */
    sharp.cache({
      memory: SHARP_CACHE_CONFIG.MEMORY,
      files: SHARP_CACHE_CONFIG.FILES,
      items: SHARP_CACHE_CONFIG.ITEMS,
    });
    sharp.concurrency(SHARP_CACHE_CONFIG.CONCURRENCY);
  }

  /**
   * 변환 파라미터 검증 및 제한
   */
  private validateTransformParams(
    params: ImageTransformParams,
  ): ImageTransformParams {
    const validated = { ...params };
    const dpr = validated.dpr || RESOURCE_LIMITS.IMAGE.MIN_DPR;

    // DPR을 고려한 최대 크기 제한 (메모리 보호)
    if (validated.width) {
      const actualWidth = Math.round(validated.width * dpr);
      if (actualWidth > RESOURCE_LIMITS.IMAGE.MAX_RESIZE_WIDTH) {
        validated.width = Math.floor(
          RESOURCE_LIMITS.IMAGE.MAX_RESIZE_WIDTH / dpr,
        );
      }
    }

    if (validated.height) {
      const actualHeight = Math.round(validated.height * dpr);
      if (actualHeight > RESOURCE_LIMITS.IMAGE.MAX_RESIZE_HEIGHT) {
        validated.height = Math.floor(
          RESOURCE_LIMITS.IMAGE.MAX_RESIZE_HEIGHT / dpr,
        );
      }
    }

    // 백분율 기반 extract 검증 (0-100)
    if (validated.extract) {
      validated.extract = validateExtractPercent(validated.extract);
    }

    // 블러 강도 제한 (CPU 보호)
    if (validated.blur && validated.blur > RESOURCE_LIMITS.IMAGE.MAX_BLUR) {
      validated.blur = RESOURCE_LIMITS.IMAGE.MAX_BLUR;
    }

    // 회전 각도 정규화
    if (validated.rotation) {
      validated.rotation = validated.rotation % 360;
    }

    // DPR 값 제한
    if (
      validated.dpr &&
      (validated.dpr < RESOURCE_LIMITS.IMAGE.MIN_DPR ||
        validated.dpr > RESOURCE_LIMITS.IMAGE.MAX_DPR)
    ) {
      validated.dpr = Math.min(
        Math.max(validated.dpr, RESOURCE_LIMITS.IMAGE.MIN_DPR),
        RESOURCE_LIMITS.IMAGE.MAX_DPR,
      );
    }

    // Quality 값 제한
    if (validated.quality) {
      validated.quality = Math.min(
        Math.max(validated.quality, RESOURCE_LIMITS.IMAGE.MIN_QUALITY),
        RESOURCE_LIMITS.IMAGE.MAX_QUALITY,
      );
    }

    return validated;
  }

  /**
   * AVIF 고해상도 이미지 메모리 보호 검증
   *
   * AVIF는 극도로 높은 압축률(JPEG 대비 50%+)을 가져서
   * 파일 크기가 작아도 디코딩 시 메모리가 폭발할 수 있음.
   * 예: 472KB 파일 → 287MB+ 메모리 사용 (4392×16384 해상도)
   *
   * @returns 픽셀 수 초과 시 원본 반환 결과, 정상이면 null
   */
  private async checkAvifPixelLimit(
    buffer: Buffer,
    contentType: string,
    context: string,
  ): Promise<{
    buffer: Buffer;
    contentType: string;
    isOriginal: true;
    failureReason: 'pixel-limit-exceeded';
    failureMessage: string;
  } | null> {
    const isAvif = contentType.toLowerCase() === 'image/avif';
    if (!isAvif) {
      return null;
    }

    const metadata = await sharp(buffer).metadata();
    const totalPixels = (metadata.width || 0) * (metadata.height || 0);

    if (totalPixels > RESOURCE_LIMITS.IMAGE.AVIF_MAX_SAFE_PIXELS) {
      this.logger.warn('AVIF 이미지 픽셀 수 초과로 원본 반환', {
        context,
        width: metadata.width,
        height: metadata.height,
        totalPixels: totalPixels.toLocaleString(),
        limit: RESOURCE_LIMITS.IMAGE.AVIF_MAX_SAFE_PIXELS.toLocaleString(),
      });

      return {
        buffer,
        contentType,
        isOriginal: true,
        failureReason: 'pixel-limit-exceeded',
        failureMessage: `AVIF image pixel count (${totalPixels.toLocaleString()}) exceeds limit (${RESOURCE_LIMITS.IMAGE.AVIF_MAX_SAFE_PIXELS.toLocaleString()})`,
      };
    }

    return null;
  }

  /**
   * format 문자열을 MIME 타입으로 변환
   */
  private getContentTypeFromFormat(format: string): `image/${string}` {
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
      case 'tiff':
      case 'tif':
        return 'image/tiff';
      case 'svg':
        return 'image/svg+xml';
      default:
        return 'image/jpeg';
    }
  }

  /**
   * 비디오 포맷 여부 확인
   */
  private isVideoFormat(format?: string): format is 'mp4' | 'webm' {
    return format === 'mp4' || format === 'webm';
  }

  /**
   * 비디오로 변환 가능한 이미지 포맷 확인
   * GIF, Animated WebP 지원
   */
  private isConvertibleToVideo(format: string): boolean {
    const convertibleFormats = ['gif', 'webp'];
    return convertibleFormats.includes(format.toLowerCase());
  }

  /**
   * 애니메이션 이미지 → Video (MP4/WebM) 변환 처리
   * GIF, Animated WebP 지원
   *
   * @param imageBuffer - 애니메이션 이미지 버퍼
   * @param originalFormat - 원본 포맷 (gif, webp)
   * @param targetFormat - 출력 포맷 ('mp4' | 'webm')
   * @param params - 변환 파라미터 (width, height, quality)
   * @returns 변환된 비디오 버퍼와 Content-Type
   */
  private async processAnimatedToVideo(
    imageBuffer: Buffer,
    originalFormat: string,
    targetFormat: 'mp4' | 'webm',
    params: ImageTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const startTime = Date.now();

    // 1. 지원 포맷 확인 (GIF, WebP)
    const normalizedFormat = originalFormat.toLowerCase();
    const isGif =
      normalizedFormat === 'gif' || normalizedFormat === 'image/gif';
    const isWebp =
      normalizedFormat === 'webp' || normalizedFormat === 'image/webp';
    const isSupportedFormat = isGif || isWebp;

    if (!isSupportedFormat) {
      this.logger.warn('비디오 변환은 GIF, Animated WebP에서만 지원됩니다', {
        context: 'ImageService.processAnimatedToVideo',
        originalFormat,
        targetFormat,
      });

      // 지원하지 않는 포맷은 원본 반환
      return {
        buffer: imageBuffer,
        contentType: originalFormat.startsWith('image/')
          ? originalFormat
          : `image/${originalFormat}`,
      };
    }

    const formatName = isGif ? 'GIF' : 'WebP';

    // 2. 애니메이션 여부 확인
    // 대용량 파일(50MB+)은 Sharp 픽셀 제한 초과 위험으로 우회
    // FFmpeg는 정적/애니메이션 구분 없이 처리 가능하므로 바로 변환 시도
    const isLargeFile =
      imageBuffer.length >= RESOURCE_LIMITS.IMAGE.DEFAULT_MAX_SIZE;

    if (!isLargeFile) {
      // 소용량 파일: Sharp로 애니메이션 여부 확인
      try {
        const metadata = await sharp(imageBuffer, {
          animated: true,
        }).metadata();
        const isAnimated = (metadata.pages || 1) > 1;

        if (!isAnimated) {
          this.logger.warn(
            `정적 ${formatName}는 비디오 변환을 지원하지 않습니다`,
            {
              context: 'ImageService.processAnimatedToVideo',
              format: formatName,
              pages: metadata.pages,
              suggestion: 'format:webp 또는 format:avif 사용을 권장합니다',
            },
          );

          // 정적 이미지는 원본 반환
          return {
            buffer: imageBuffer,
            contentType: isGif ? 'image/gif' : 'image/webp',
          };
        }
      } catch (error) {
        // Sharp 에러 시 FFmpeg로 변환 시도
        this.logger.warn('Sharp 메타데이터 읽기 실패, FFmpeg로 변환 시도', {
          context: 'ImageService.processAnimatedToVideo',
          error: error instanceof Error ? error.message : String(error),
        });
      }
    } else {
      // 대용량 파일: Sharp 우회, FFmpeg로 바로 변환
      this.logger.log('대용량 파일 감지: Sharp 우회, FFmpeg로 직접 변환', {
        context: 'ImageService.processAnimatedToVideo',
        fileSize: `${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`,
        format: formatName,
        targetFormat,
      });
    }

    // 3. FFmpeg를 사용한 애니메이션 → Video 변환
    const ffmpegArgs = getGifToVideoArgs({
      format: targetFormat,
      width: params.width,
      height: params.height,
      quality: params.quality,
    });

    const result = await executeFFmpeg({
      input: imageBuffer,
      outputFormat: targetFormat,
      args: ffmpegArgs,
    });

    const duration = Date.now() - startTime;
    const compressionRatio = (
      ((imageBuffer.length - result.buffer.length) / imageBuffer.length) *
      100
    ).toFixed(1);

    this.logger.log(`${formatName} → Video 변환 완료`, {
      context: 'ImageService.processAnimatedToVideo',
      sourceFormat: formatName,
      targetFormat,
      width: params.width,
      height: params.height,
      quality: params.quality,
      inputSize: `${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`,
      outputSize: `${(result.buffer.length / 1024 / 1024).toFixed(2)}MB`,
      compressionRatio: `${compressionRatio}%`,
      duration: `${duration}ms`,
      usedSharpMetadata: !isLargeFile,
    });

    return {
      buffer: result.buffer,
      contentType: targetFormat === 'mp4' ? 'video/mp4' : 'video/webm',
    };
  }

  /**
   * 애니메이션 이미지 → Video (MP4/WebM) 스트리밍 변환
   *
   * FFmpeg 파이프 스트리밍으로 변환 결과를 점진적으로 출력
   * 대용량 GIF/WebP를 빠르게 클라이언트에 전달 가능
   *
   * @param imageBuffer - 애니메이션 이미지 버퍼
   * @param originalFormat - 원본 포맷 (gif, webp)
   * @param targetFormat - 출력 포맷 ('mp4' | 'webm')
   * @param params - 변환 파라미터 (width, height, quality)
   * @returns 스트리밍 결과 (stream, contentType, done)
   */
  processAnimatedToVideoStream(
    imageBuffer: Buffer,
    originalFormat: string,
    targetFormat: 'mp4' | 'webm',
    params: ImageTransformParams,
  ): FFmpegStreamResult {
    const normalizedFormat = originalFormat.toLowerCase();
    const isGif =
      normalizedFormat === 'gif' || normalizedFormat === 'image/gif';
    const formatName = isGif ? 'GIF' : 'WebP';

    this.logger.log(`${formatName} → Video 스트리밍 변환 시작`, {
      context: 'ImageService.processAnimatedToVideoStream',
      sourceFormat: formatName,
      targetFormat,
      inputSize: `${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`,
      width: params.width,
      height: params.height,
      quality: params.quality,
    });

    // 스트리밍용 FFmpeg 인자 생성
    const ffmpegArgs = getGifToVideoStreamArgs({
      format: targetFormat,
      width: params.width,
      height: params.height,
      quality: params.quality,
      streaming: true,
    });

    const contentType = targetFormat === 'mp4' ? 'video/mp4' : 'video/webm';

    // FFmpeg 파이프 스트리밍 실행
    return executeFFmpegStream({
      input: imageBuffer,
      outputFormat: targetFormat,
      args: ffmpegArgs,
      contentType,
    });
  }

  /**
   * 대용량 이미지 → WebP 변환 (FFmpeg 기반)
   *
   * 50MB+ 이미지를 메모리 효율적으로 WebP로 변환
   * Sharp 대신 FFmpeg를 사용하여 메모리 폭발 방지
   *
   * @param imageBuffer - 원본 이미지 버퍼
   * @param originalFormat - 원본 포맷 (jpeg, png, gif 등)
   * @param params - 변환 파라미터 (width, height, quality)
   * @returns 변환된 WebP 버퍼와 Content-Type
   */
  async processLargeImageToWebp(
    imageBuffer: Buffer,
    originalFormat: string,
    params: ImageTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const startTime = Date.now();

    // 포맷 정규화
    const normalizedFormat = originalFormat.includes('/')
      ? originalFormat.split('/')[1]
      : originalFormat.toLowerCase();

    // 애니메이션 여부 확인 (GIF, Animated WebP)
    const isAnimatedFormat = ['gif', 'webp'].includes(normalizedFormat);
    let isAnimated = false;

    // 대용량 파일(50MB+)은 Sharp 픽셀 제한 초과 위험으로 우회
    // GIF는 대부분 애니메이션이므로 애니메이션으로 간주
    const isLargeFile =
      imageBuffer.length >= RESOURCE_LIMITS.IMAGE.DEFAULT_MAX_SIZE;

    if (isAnimatedFormat) {
      if (isLargeFile) {
        // 대용량 GIF/WebP는 애니메이션으로 간주 (Sharp 우회)
        // FFmpeg는 정적 이미지도 문제없이 처리 가능
        isAnimated = true;

        this.logger.log('대용량 파일 감지: Sharp 우회, 애니메이션으로 간주', {
          context: 'ImageService.processLargeImageToWebp',
          fileSize: `${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`,
          format: normalizedFormat,
        });
      } else {
        // 소용량 파일: Sharp로 애니메이션 여부 확인
        try {
          const metadata = await sharp(imageBuffer, {
            animated: true,
          }).metadata();
          isAnimated = (metadata.pages || 1) > 1;
        } catch {
          // Sharp 에러 시 애니메이션으로 간주 (안전하게)
          isAnimated = true;
          this.logger.warn('Sharp 메타데이터 읽기 실패, 애니메이션으로 간주', {
            context: 'ImageService.processLargeImageToWebp',
          });
        }
      }
    }

    // PNG인 경우 무손실 압축 사용
    const isLosslessSource = normalizedFormat === 'png';

    // FFmpeg WebP 변환 실행
    const ffmpegArgs = getImageToWebpArgs({
      width: params.width,
      height: params.height,
      quality: params.quality ?? 85,
      lossless: isLosslessSource && !params.quality, // 품질 지정 없으면 무손실
      animated: isAnimated,
    });

    const result = await executeFFmpeg({
      input: imageBuffer,
      outputFormat: 'webp',
      args: ffmpegArgs,
    });

    const duration = Date.now() - startTime;
    const compressionRatio = (
      ((imageBuffer.length - result.buffer.length) / imageBuffer.length) *
      100
    ).toFixed(1);

    this.logger.log('대용량 이미지 → WebP 변환 완료 (FFmpeg)', {
      context: 'ImageService.processLargeImageToWebp',
      sourceFormat: normalizedFormat,
      isAnimated,
      width: params.width,
      height: params.height,
      quality: params.quality,
      inputSize: `${(imageBuffer.length / 1024 / 1024).toFixed(2)}MB`,
      outputSize: `${(result.buffer.length / 1024 / 1024).toFixed(2)}MB`,
      compressionRatio: `${compressionRatio}%`,
      duration: `${duration}ms`,
    });

    return {
      buffer: result.buffer,
      contentType: 'image/webp',
    };
  }

  /**
   * 이미지 변환 처리
   */
  async transformImage(
    request: FastifyRequest,
    image: { buffer: Buffer; contentType: string },
    transformParams: ImageTransformParams,
  ): Promise<ImageTransformResult> {
    const startTime = Date.now();
    const inputSize = image.buffer.length;

    try {
      // AVIF 고해상도 이미지 메모리 보호 검증
      const avifLimitResult = await this.checkAvifPixelLimit(
        image.buffer,
        image.contentType,
        'ImageService.transformImage',
      );
      if (avifLimitResult) {
        return avifLimitResult;
      }

      // 변환 파라미터 검증 및 제한
      const validatedParams = this.validateTransformParams(transformParams);

      // 변환 파라미터가 없는 경우 원본 반환
      const hasTransformParams = Object.values(validatedParams).some(
        (value) => value !== undefined && value !== false,
      );

      if (!hasTransformParams) {
        this.logger.log('변환 파라미터 없음 - 원본 반환', {
          context: 'ImageService.transformImage',
          contentType: image.contentType,
          size: `${(inputSize / 1024).toFixed(2)}KB`,
        });

        return {
          buffer: image.buffer,
          contentType: image.contentType,
          isOriginal: true,
        };
      }

      // Accept 헤더 추출 (auto 포맷 결정용)
      const acceptHeader = request.headers['accept'];

      // 이미지 변환 처리 (Sharp 사용)
      const transformedImage = await this.processImage(
        image.buffer,
        image.contentType,
        validatedParams, // 검증된 파라미터 사용
        acceptHeader,
      );

      const duration = Date.now() - startTime;
      const outputSize = transformedImage.buffer.length;
      const compressionRatio = (
        ((inputSize - outputSize) / inputSize) *
        100
      ).toFixed(1);

      this.logger.log('이미지 변환 완료', {
        context: 'ImageService.transformImage',
        transform: {
          width: validatedParams.width,
          height: validatedParams.height,
          format: validatedParams.format,
          dpr: validatedParams.dpr,
        },
        performance: {
          duration: `${duration}ms`,
        },
        size: {
          input: `${(inputSize / 1024).toFixed(2)}KB`,
          output: `${(outputSize / 1024).toFixed(2)}KB`,
          compression: `${compressionRatio}%`,
        },
      });

      return {
        buffer: transformedImage.buffer,
        contentType: transformedImage.contentType,
        isOriginal: false,
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      // Sharp 에러 분류
      const classified = classifySharpError(error as Error);

      this.logger.logError(
        'ImageService.transformImage',
        classified.message,
        error as Error,
        {
          reason: classified.reason,
          suggestion: classified.suggestion,
          transform: transformParams,
          duration: `${duration}ms`,
          inputSize: `${(inputSize / 1024).toFixed(2)}KB`,
        },
      );

      // 변환 실패 시 원본 이미지 반환
      try {
        return {
          buffer: image.buffer,
          contentType: image.contentType,
          isOriginal: true,
          failureReason: classified.reason,
          failureMessage: classified.message,
          failureSuggestion: classified.suggestion,
        };
      } catch (originalError) {
        // 원본 이미지도 가져올 수 없는 경우
        this.logger.logError(
          'ImageService.transformImage',
          '원본 이미지 반환 실패',
          originalError as Error,
        );
        throw originalError;
      }
    }
  }

  /**
   * URL에서 이미지 가져오기 (CloudFront URL 지원)
   *
   * @param imageUrl - 이미지 URL
   */
  async getImageFromUrl(
    imageUrl: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    const startTime = Date.now();

    try {
      const result = await this.cloudfrontService.fetchImage(imageUrl);
      const duration = Date.now() - startTime;

      this.logger.log('URL에서 이미지 로드 완료', {
        context: 'ImageService.getImageFromUrl',
        imageUrl,
        size: `${(result.buffer.length / 1024).toFixed(2)}KB`,
        duration: `${duration}ms`,
      });

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;

      this.logger.logError(
        'ImageService.getImageFromUrl',
        'URL에서 이미지 로드 실패',
        error as Error,
        {
          imageUrl,
          duration: `${duration}ms`,
        },
      );

      return null;
    }
  }

  /**
   * 원본 이미지 가져오기 (멀티테넌트 지원)
   *
   * @param storageType - 스토리지 타입 ('default' | 'user-s3')
   * @param filePath - 파일 경로 (organizationId 포함)
   * @returns 이미지 버퍼와 contentType, 실패 시 null
   */
  async getOriginalImage(
    storageType: string,
    filePath: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      // 동적 자격증명으로 S3에서 이미지 가져오기
      const imageObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      if (!imageObject.Body) {
        throw new Error(`이미지를 찾을 수 없습니다: ${s3Key}`);
      }

      let imageBuffer: Buffer;

      // Body가 ReadableStream인 경우 Buffer로 변환
      if (imageObject.Body instanceof Buffer) {
        imageBuffer = imageObject.Body;
      } else {
        // ReadableStream을 Buffer로 변환
        const chunks: Buffer[] = [];
        for await (const chunk of imageObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        imageBuffer = Buffer.concat(chunks);
      }

      // ContentType이 없는 경우 파일 확장자로 추정
      let contentType = imageObject.ContentType;
      if (!contentType) {
        const extension = filePath.split('.').pop()?.toLowerCase();
        switch (extension) {
          case 'jpg':
          case 'jpeg':
            contentType = 'image/jpeg';
            break;
          case 'png':
            contentType = 'image/png';
            break;
          case 'webp':
            contentType = 'image/webp';
            break;
          case 'avif':
            contentType = 'image/avif';
            break;
          case 'gif':
            contentType = 'image/gif';
            break;
          default:
            contentType = 'image/jpeg';
        }
      }

      return {
        buffer: imageBuffer,
        contentType,
      };
    } catch {
      return null;
    }
  }

  /**
   * S3 Pre-signed URL 생성
   * 대용량 이미지 파일을 위한 직접 다운로드 URL 생성
   *
   * @param storageType - 스토리지 타입 ('default' | 'user-s3')
   * @param imageKey - S3 객체 키
   * @param expiresIn - URL 유효 시간 (초 단위, 기본 3600초 = 1시간)
   * @returns Pre-signed URL
   */
  async generatePresignedUrl(
    storageType: string,
    imageKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    this.logger.log(`Generating Pre-signed URL for large image: ${imageKey}`, {
      storageType,
      imageKey,
      expiresIn,
    });

    // 통합된 credential 가져오기
    const credentials = this.s3Service.getCredentialsForResource(storageType);

    // S3 키 생성
    const s3Key = buildS3Key(storageType, imageKey);

    // S3Service를 통해 Pre-signed URL 생성 (동적 자격증명)
    const presignedUrl =
      await this.s3Service.generatePresignedUrlWithCredentials(
        credentials,
        s3Key,
        expiresIn,
      );

    return presignedUrl;
  }

  /**
   * 스트리밍 방식으로 원본 이미지 가져오기 (메모리 효율적)
   * - 대용량 이미지 파일(50MB+)에 사용
   * - S3 Stream을 그대로 반환하여 메모리 사용 최소화
   *
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param filePath 파일 경로
   * @returns Stream과 메타데이터
   */
  async getOriginalImageStream(
    storageType: string,
    filePath: string,
  ): Promise<{
    stream: ReadableStream;
    contentType: string;
    contentLength?: number;
  }> {
    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      // S3에서 객체 가져오기 (Stream 그대로)
      const imageObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      if (!imageObject.Body) {
        throw new Error(`이미지를 찾을 수 없습니다: ${s3Key}`);
      }

      // ContentType이 없는 경우 파일 확장자로 추정
      let contentType = imageObject.ContentType;
      if (!contentType) {
        const extension = filePath.split('.').pop()?.toLowerCase();
        switch (extension) {
          case 'jpg':
          case 'jpeg':
            contentType = 'image/jpeg';
            break;
          case 'png':
            contentType = 'image/png';
            break;
          case 'webp':
            contentType = 'image/webp';
            break;
          case 'avif':
            contentType = 'image/avif';
            break;
          case 'gif':
            contentType = 'image/gif';
            break;
          default:
            contentType = 'image/jpeg';
        }
      }

      this.logger.log('이미지 스트림 준비 완료', {
        context: 'ImageService.getOriginalImageStream',
        s3Key,
        contentType,
        contentLength: imageObject.ContentLength,
      });

      // Stream 그대로 반환 (Buffer 변환 없음!)
      return {
        stream: imageObject.Body as ReadableStream,
        contentType,
        contentLength: imageObject.ContentLength,
      };
    } catch (error) {
      this.logger.logError(
        'ImageService.getOriginalImageStream',
        '이미지 스트리밍 실패',
        error as Error,
        { storageType, filePath },
      );

      throw error;
    }
  }

  /**
   * 이미지 처리 (메모리 최적화)
   * @param imageBuffer - 이미지 버퍼
   * @param originalFormat - 원본 포맷
   * @param params - 변환 파라미터
   * @param acceptHeader - Accept 헤더 (auto 포맷 결정용)
   */
  private async processImage(
    imageBuffer: Buffer,
    originalFormat: string,
    params: ImageTransformParams,
    acceptHeader?: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const processingStartTime = Date.now();
    let sharpInstance: sharp.Sharp | null = null;

    try {
      // MIME 타입을 포맷 이름으로 정규화 (image/gif → gif)
      const normalizedFormat = originalFormat.includes('/')
        ? originalFormat.split('/')[1]
        : originalFormat;

      // 비디오 포맷 변환 처리 (GIF/Animated WebP → MP4/WebM)
      // 애니메이션 이미지 소스에서만 비디오 변환 가능, 다른 포맷은 일반 이미지 처리 플로우로 진행
      if (
        this.isVideoFormat(params.format) &&
        this.isConvertibleToVideo(normalizedFormat)
      ) {
        return this.processAnimatedToVideo(
          imageBuffer,
          normalizedFormat,
          params.format,
          params,
        );
      }

      // GIF 소스일 때 모든 프레임 읽기 (애니메이션 유지)
      const isAnimatedSource = normalizedFormat === 'gif';

      // Sharp 인스턴스 생성
      sharpInstance = sharp(imageBuffer, {
        limitInputPixels: RESOURCE_LIMITS.IMAGE.MAX_INPUT_PIXELS,
        failOnError: true,
        unlimited: false, // 리소스 제한 적용
        ...(isAnimatedSource && { animated: true }),
      });

      // 원본 이미지 메타데이터 가져오기 (extract 백분율 계산용)
      const metadata = await sharpInstance.metadata();
      const imageWidth = metadata.width || 0;
      const imageHeight = metadata.height || 0;

      // 백분율 기반 extract 처리 (원본 크기 기준)
      if (params.extract && imageWidth > 0 && imageHeight > 0) {
        const extractPixels = convertPercentToPixels(
          params.extract,
          imageWidth,
          imageHeight,
        );

        sharpInstance = sharpInstance.extract(extractPixels);
      }

      // DPR을 고려한 너비와 높이 계산
      let finalWidth = imageWidth;
      let finalHeight = imageHeight;

      if (params.width || params.height || params.dpr) {
        const dpr = params.dpr || 1.0;
        const resizeOptions: sharp.ResizeOptions = {};

        // DPR 적용 및 최대 크기 제한
        // width 처리: 명시적 지정 시 또는 dpr만 단독 사용 시
        if (params.width) {
          resizeOptions.width = calculateDprDimension(
            params.width,
            dpr,
            RESOURCE_LIMITS.IMAGE.MAX_RESIZE_WIDTH,
          );
          finalWidth = resizeOptions.width;
        } else if (params.dpr && !params.height) {
          // dpr만 단독 사용 시 원본 확대
          resizeOptions.width = calculateDprDimension(
            imageWidth,
            dpr,
            RESOURCE_LIMITS.IMAGE.MAX_RESIZE_WIDTH,
          );
          finalWidth = resizeOptions.width;
        }

        // height 처리: 명시적 지정 시 또는 dpr만 단독 사용 시
        if (params.height) {
          resizeOptions.height = calculateDprDimension(
            params.height,
            dpr,
            RESOURCE_LIMITS.IMAGE.MAX_RESIZE_HEIGHT,
          );
          finalHeight = resizeOptions.height;
        } else if (params.dpr && !params.width) {
          // dpr만 단독 사용 시 원본 확대
          resizeOptions.height = calculateDprDimension(
            imageHeight,
            dpr,
            RESOURCE_LIMITS.IMAGE.MAX_RESIZE_HEIGHT,
          );
          finalHeight = resizeOptions.height;
        }

        if (params.fit) resizeOptions.fit = params.fit;

        sharpInstance = sharpInstance.resize(resizeOptions);
      }

      // 최종 출력 픽셀 수 계산 (동적 effort 계산용)
      const outputPixels = finalWidth * finalHeight;

      // 회전 처리
      if (params.rotation) {
        sharpInstance = sharpInstance.rotate(params.rotation);
      }

      // 뒤집기(up-down) 처리
      if (params.flip) {
        sharpInstance = sharpInstance.flip();
      }

      // 뒤집기(left-right) 처리
      if (params.flop) {
        sharpInstance = sharpInstance.flop();
      }

      // 블러 처리
      if (params.blur && params.blur > 0) {
        sharpInstance = sharpInstance.blur(params.blur);
      }

      // 그레이스케일 처리
      if (params.grayscale) {
        sharpInstance = sharpInstance.grayscale();
      }

      // 포맷 변환 및 최적화
      let formatProcessedBuffer: Buffer;
      let outputContentType: `image/${string}` = `image/${normalizedFormat}`;
      const accept = acceptHeader;

      switch (params.format) {
        case 'jpg':
        case 'jpeg':
          formatProcessedBuffer = await sharpInstance
            .jpeg({
              quality:
                params.quality || IMAGE_FORMAT_CONFIG.JPEG.DEFAULT_QUALITY,
              progressive: IMAGE_FORMAT_CONFIG.JPEG.PROGRESSIVE,
              force: false,
            })
            .toBuffer();
          outputContentType = this.getContentTypeFromFormat('jpeg');
          break;

        case 'png':
          formatProcessedBuffer = await sharpInstance
            .png({
              compressionLevel: IMAGE_FORMAT_CONFIG.PNG.COMPRESSION_LEVEL,
              progressive: IMAGE_FORMAT_CONFIG.PNG.PROGRESSIVE,
            })
            .toBuffer();
          outputContentType = this.getContentTypeFromFormat('png');
          break;

        case 'webp': {
          // 애니메이션 GIF 감지: metadata.pages > 1이면 다중 프레임
          const isAnimatedGif =
            normalizedFormat === 'gif' && (metadata.pages || 1) > 1;

          formatProcessedBuffer = await sharpInstance
            .webp({
              quality:
                params.quality ||
                (isAnimatedGif
                  ? IMAGE_FORMAT_CONFIG.ANIMATED_WEBP.DEFAULT_QUALITY
                  : IMAGE_FORMAT_CONFIG.WEBP.DEFAULT_QUALITY),
              effort: calculateDynamicEffort(outputPixels, 'webp'),
              // 애니메이션 GIF일 때만 애니메이션 옵션 적용
              ...(isAnimatedGif && {
                loop:
                  params.loop ??
                  metadata.loop ??
                  IMAGE_FORMAT_CONFIG.ANIMATED_WEBP.DEFAULT_LOOP,
                // 원본 GIF의 프레임별 delay 정보 사용 (params.delay로 오버라이드 가능)
                delay: params.delay ?? metadata.delay,
              }),
            })
            .toBuffer();
          outputContentType = this.getContentTypeFromFormat('webp');
          break;
        }

        case 'avif':
          // AVIF 변환 최적화: 픽셀 수에 따라 동적 effort 조정
          // 100M+ 픽셀: effort 2 (최고 속도)
          // 50M-100M 픽셀: effort 3 (균형)
          // 50M 미만 픽셀: effort 4 (기본값)
          formatProcessedBuffer = await sharpInstance
            .avif({
              quality:
                params.quality || IMAGE_FORMAT_CONFIG.AVIF.DEFAULT_QUALITY,
              effort: calculateDynamicEffort(outputPixels, 'avif'),
            })
            .toBuffer();
          outputContentType = this.getContentTypeFromFormat('avif');
          break;

        case 'gif': {
          formatProcessedBuffer = await sharpInstance
            .gif({
              dither: params.dither ?? IMAGE_FORMAT_CONFIG.GIF.DITHER,
              effort: IMAGE_FORMAT_CONFIG.GIF.EFFORT,
              colors: params.colors ?? IMAGE_FORMAT_CONFIG.GIF.COLORS,
              loop: params.loop ?? 0,
              delay: params.delay,
            })
            .toBuffer();
          outputContentType = this.getContentTypeFromFormat('gif');
          break;
        }

        case 'tiff':
        case 'tif':
          formatProcessedBuffer = await sharpInstance
            .tiff({
              compression: IMAGE_FORMAT_CONFIG.TIFF.COMPRESSION,
              quality: IMAGE_FORMAT_CONFIG.TIFF.QUALITY,
              tile: IMAGE_FORMAT_CONFIG.TIFF.TILE,
            })
            .toBuffer();
          outputContentType = this.getContentTypeFromFormat('tiff');
          break;

        case 'auto': {
          // 브라우저에 맞는 포맷으로 변환 (Accept 헤더 기반)
          // Accept 헤더가 없으면 원본 포맷 유지 (iOS/Android 앱 등에서 헤더 누락 가능)
          if (!accept) {
            return {
              buffer: await sharpInstance.toBuffer(),
              contentType: `image/${normalizedFormat}`,
            };
          }

          // 애니메이션 GIF 감지: metadata.pages > 1이면 다중 프레임
          const isAnimatedGif =
            normalizedFormat === 'gif' && (metadata.pages || 1) > 1;

          if (isAnimatedGif && accept.includes('image/webp')) {
            // 애니메이션 GIF → WebP (60% 용량 감소)
            // AVIF는 애니메이션 지원이 제한적이므로 WebP 우선
            formatProcessedBuffer = await sharpInstance
              .webp({
                quality:
                  params.quality ||
                  IMAGE_FORMAT_CONFIG.ANIMATED_WEBP.DEFAULT_QUALITY,
                effort: calculateDynamicEffort(outputPixels, 'webp'),
                loop:
                  params.loop ??
                  metadata.loop ??
                  IMAGE_FORMAT_CONFIG.ANIMATED_WEBP.DEFAULT_LOOP,
                // 원본 GIF의 프레임별 delay 정보 사용
                delay: params.delay ?? metadata.delay,
              })
              .toBuffer();
            outputContentType = this.getContentTypeFromFormat('webp');
          } else if (isAnimatedGif) {
            // 애니메이션 GIF + WebP 미지원 → 원본 GIF 유지
            return {
              buffer: await sharpInstance.toBuffer(),
              contentType: `image/${normalizedFormat}`,
            };
          } else if (accept.includes('image/avif')) {
            formatProcessedBuffer = await sharpInstance
              .avif({
                quality:
                  params.quality || IMAGE_FORMAT_CONFIG.AVIF.DEFAULT_QUALITY,
                effort: calculateDynamicEffort(outputPixels, 'avif'),
              })
              .toBuffer();
            outputContentType = this.getContentTypeFromFormat('avif');
          } else if (accept.includes('image/webp')) {
            formatProcessedBuffer = await sharpInstance
              .webp({
                quality:
                  params.quality || IMAGE_FORMAT_CONFIG.WEBP.DEFAULT_QUALITY,
                effort: calculateDynamicEffort(outputPixels, 'webp'),
              })
              .toBuffer();
            outputContentType = this.getContentTypeFromFormat('webp');
          } else {
            // AVIF/WebP 미지원 시 원본 포맷 유지
            return {
              buffer: await sharpInstance.toBuffer(),
              contentType: `image/${normalizedFormat}`,
            };
          }
          break;
        }

        default:
          return {
            buffer: await sharpInstance.toBuffer(),
            contentType: `image/${normalizedFormat}`,
          };
      }

      const processingDuration = Date.now() - processingStartTime;

      this.logger.log('Sharp 이미지 처리 완료', {
        context: 'ImageService.processImage',
        format: outputContentType,
        processingDuration: `${processingDuration}ms`,
        outputSize: `${(formatProcessedBuffer.length / 1024).toFixed(2)}KB`,
      });

      return {
        buffer: formatProcessedBuffer,
        contentType: outputContentType,
      };
    } finally {
      // Sharp 인스턴스 명시적 정리
      if (sharpInstance) {
        try {
          sharpInstance.destroy();
        } catch (destroyError) {
          this.logger.warn('Sharp 인스턴스 정리 실패', {
            context: 'ImageService.processImage',
            error:
              destroyError instanceof Error
                ? destroyError.message
                : String(destroyError),
          });
        }
      }
    }
  }

  // ========================================
  // IResourceService 인터페이스 구현
  // ========================================

  /**
   * IResourceService.getOriginalResource 구현
   * 기존 getOriginalImage 메서드 위임
   */
  async getOriginalResource(
    storageType: string,
    filePath: string,
  ): Promise<BufferResponse | null> {
    return this.getOriginalImage(storageType, filePath);
  }

  /**
   * IResourceService.getOriginalResourceStream 구현
   * 기존 getOriginalImageStream 메서드 위임
   */
  async getOriginalResourceStream(
    storageType: string,
    filePath: string,
  ): Promise<StreamingResponse> {
    return this.getOriginalImageStream(storageType, filePath);
  }

  /**
   * IResourceService.transformResource 구현
   * Request 없이 이미지 변환 수행
   *
   * @param originalBuffer - 원본 이미지 버퍼
   * @param transformParams - 변환 파라미터 (ImageTransformParams)
   * @param additionalParams - [0]: contentType, [1]: acceptHeader
   */
  async transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
    ...additionalParams: unknown[]
  ): Promise<BaseTransformResult> {
    const startTime = Date.now();
    const inputSize = originalBuffer.length;
    const params = transformParams as ImageTransformParams;
    const contentType = (additionalParams[0] as string) || 'image/jpeg';
    const acceptHeader = additionalParams[1] as string | undefined;

    try {
      // AVIF 고해상도 이미지 메모리 보호 검증
      const avifLimitResult = await this.checkAvifPixelLimit(
        originalBuffer,
        contentType,
        'ImageService.transformResource',
      );
      if (avifLimitResult) {
        return avifLimitResult;
      }

      // 변환 파라미터 검증 및 제한
      const validatedParams = this.validateTransformParams(params);

      // 변환 파라미터가 없는 경우 원본 반환
      const hasTransformParams = Object.values(validatedParams).some(
        (value) => value !== undefined && value !== false,
      );

      if (!hasTransformParams) {
        this.logger.log('변환 파라미터 없음 - 원본 반환', {
          context: 'ImageService.transformResource',
          contentType,
          size: `${(inputSize / 1024).toFixed(2)}KB`,
        });

        return {
          buffer: originalBuffer,
          contentType,
          isOriginal: true,
        };
      }

      // 대용량 이미지(50MB+) + WebP 변환 시 FFmpeg 사용 (메모리 효율적)
      const isLargeFile = inputSize >= RESOURCE_LIMITS.IMAGE.DEFAULT_MAX_SIZE;
      const isWebpConversion = validatedParams.format === 'webp';

      let transformedImage: { buffer: Buffer; contentType: string };

      if (isLargeFile && isWebpConversion) {
        // FFmpeg 기반 WebP 변환 (대용량 이미지)
        transformedImage = await this.processLargeImageToWebp(
          originalBuffer,
          contentType,
          validatedParams,
        );
      } else {
        // Sharp 기반 이미지 변환 (일반 이미지)
        transformedImage = await this.processImage(
          originalBuffer,
          contentType,
          validatedParams,
          acceptHeader,
        );
      }

      const duration = Date.now() - startTime;
      const outputSize = transformedImage.buffer.length;
      const compressionRatio = (
        ((inputSize - outputSize) / inputSize) *
        100
      ).toFixed(1);

      this.logger.log('이미지 변환 완료 (transformResource)', {
        context: 'ImageService.transformResource',
        transform: {
          width: validatedParams.width,
          height: validatedParams.height,
          format: validatedParams.format,
          dpr: validatedParams.dpr,
        },
        performance: {
          duration: `${duration}ms`,
        },
        size: {
          input: `${(inputSize / 1024).toFixed(2)}KB`,
          output: `${(outputSize / 1024).toFixed(2)}KB`,
          compression: `${compressionRatio}%`,
        },
      });

      return {
        buffer: transformedImage.buffer,
        contentType: transformedImage.contentType,
        isOriginal: false,
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      // Sharp 에러 분류
      const classified = classifySharpError(error as Error);

      this.logger.logError(
        'ImageService.transformResource',
        classified.message,
        error as Error,
        {
          reason: classified.reason,
          suggestion: classified.suggestion,
          transform: params,
          duration: `${duration}ms`,
          inputSize: `${(inputSize / 1024).toFixed(2)}KB`,
        },
      );

      // 변환 실패 시 원본 이미지 반환
      return {
        buffer: originalBuffer,
        contentType,
        isOriginal: true,
        failureReason: classified.reason,
        failureMessage: classified.message,
        failureSuggestion: classified.suggestion,
      };
    }
  }
}

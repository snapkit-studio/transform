import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import {
  ModelTransformParams,
  hasModelTransform,
  getModelMimeType,
} from './types/model-transform.types';
import { convertModelFormat, optimizeModel } from '@/common/utils/model.util';

/**
 * Model Service
 * 3D 모델 파일 처리 서비스
 *
 * Stage 1: 기본 구조 및 포맷 변환
 * - 🚧 PLANNED - GLB ↔ GLTF 변환
 * - 🚧 PLANNED - OBJ/MTL → GLTF 변환
 * - 🚧 PLANNED - 모델 최적화 (메쉬, 텍스처)
 * - 🚧 PLANNED - 썸네일 생성
 */
@Injectable()
export class ModelService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
  ) {}

  /**
   * 원본 3D 모델 파일 가져오기
   * @param modelKey S3 객체 키
   */
  async getOriginalModel(
    modelKey: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // Default 스토리지 자격증명 가져오기
      const credentials = this.s3Service.getCredentialsForResource('default');

      // S3에서 객체 가져오기 (동적 자격증명 사용)
      const modelObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        modelKey,
      );
      if (!modelObject.Body)
        throw new Error(`3D 모델을 찾을 수 없습니다: ${modelKey}`);

      let modelBuffer: Buffer;
      if (modelObject.Body instanceof Buffer) {
        modelBuffer = modelObject.Body;
      } else {
        const chunks: Buffer[] = [];
        for await (const chunk of modelObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        modelBuffer = Buffer.concat(chunks);
      }

      let contentType = modelObject.ContentType;
      if (!contentType) {
        const extension = modelKey.split('.').pop()?.toLowerCase();
        contentType = this.getContentTypeFromExtension(extension || 'glb');
      }

      this.logger.log('원본 3D 모델 로드 완료', {
        context: 'ModelService.getOriginalModel',
        modelKey,
        size: `${(modelBuffer.length / 1024).toFixed(2)}KB`,
      });

      return { buffer: modelBuffer, contentType };
    } catch (error) {
      this.logger.logError(
        'ModelService.getOriginalModel',
        '3D 모델 로드 실패',
        error as Error,
        { modelKey },
      );
      return null;
    }
  }

  /**
   * 3D 모델 변환 처리
   * @param originalBuffer 원본 모델 버퍼
   * @param originalFormat 원본 포맷 (gltf, glb, obj)
   * @param transform 변환 파라미터
   */
  async transformModel(
    originalBuffer: Buffer,
    originalFormat: string,
    transform: ModelTransformParams,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    try {
      // 변환 파라미터가 없으면 원본 반환
      if (!hasModelTransform(transform)) {
        return {
          buffer: originalBuffer,
          contentType: this.getContentTypeFromExtension(originalFormat),
        };
      }

      let resultBuffer = originalBuffer;
      let currentFormat = originalFormat;

      // 1. 포맷 변환
      if (transform.format && transform.format !== 'auto') {
        if (this.needsFormatConversion(currentFormat, transform.format)) {
          resultBuffer = await convertModelFormat(resultBuffer, {
            from: currentFormat as 'gltf' | 'glb' | 'obj',
            to: transform.format,
          });
          currentFormat = transform.format;

          this.logger.log('3D 모델 포맷 변환 완료', {
            context: 'ModelService.transformModel',
            from: originalFormat,
            to: transform.format,
            size: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
          });
        }
      }

      // 2. 최적화 (GLTF/GLB만 지원)
      if (
        (currentFormat === 'gltf' || currentFormat === 'glb') &&
        (transform.optimize ||
          transform.compress ||
          transform.textureSize ||
          transform.textureQuality)
      ) {
        // textureFormat은 png, jpg, webp만 지원 (basis, ktx2는 향후 추가 예정)
        const supportedTextureFormat =
          transform.textureFormat &&
          ['png', 'jpg', 'webp'].includes(transform.textureFormat)
            ? (transform.textureFormat as 'png' | 'jpg' | 'webp')
            : undefined;

        resultBuffer = await optimizeModel(resultBuffer, {
          compress: transform.compress,
          quality: transform.quality,
          decimation: transform.decimation,
          textureSize: transform.textureSize,
          textureQuality: transform.textureQuality,
          textureFormat: supportedTextureFormat,
        });

        this.logger.log('3D 모델 최적화 완료', {
          context: 'ModelService.transformModel',
          compress: transform.compress,
          quality: transform.quality,
          size: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
        });
      }

      // 3. 썸네일 생성 (향후 구현 예정)
      if (transform.thumbnail) {
        this.logger.warn('썸네일 생성 기능은 아직 구현되지 않았습니다', {
          context: 'ModelService.transformModel',
          thumbnail: transform.thumbnail,
        });
      }

      const contentType = getModelMimeType(currentFormat);

      return { buffer: resultBuffer, contentType };
    } catch (error) {
      this.logger.logError(
        'ModelService.transformModel',
        '3D 모델 변환 실패',
        error as Error,
        { originalFormat, transform },
      );
      throw error;
    }
  }

  /**
   * 포맷 변환이 필요한지 확인
   */
  private needsFormatConversion(from: string, to: string): boolean {
    // 동일 포맷이면 변환 불필요
    if (from === to) return false;

    // GLB와 GLTF는 상호 변환 가능
    if (
      (from === 'glb' && to === 'gltf') ||
      (from === 'gltf' && to === 'glb')
    ) {
      return true;
    }

    // OBJ는 GLTF/GLB로 변환 가능
    if (from === 'obj' && (to === 'gltf' || to === 'glb')) {
      return true;
    }

    // 그 외는 변환 불가
    return false;
  }

  /**
   * 파일 확장자에서 Content-Type 가져오기
   */
  private getContentTypeFromExtension(extension: string): string {
    const mimeTypes: Record<string, string> = {
      gltf: 'model/gltf+json',
      glb: 'model/gltf-binary',
      obj: 'model/obj',
      mtl: 'model/mtl',
      usdz: 'model/vnd.usdz+zip',
    };
    return mimeTypes[extension] || 'application/octet-stream';
  }
}

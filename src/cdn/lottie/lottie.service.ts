import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import {
  LottieTransformQuery,
  hasLottieTransform,
} from './types/lottie-transform.types';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type {
  StreamingResponse,
  BufferResponse,
} from '@/common/types/resource-processing.types';

/**
 * Lottie 애니메이션 JSON 구조
 * Bodymovin/Lottie 표준 포맷
 */
interface LottieJSON {
  v?: string; // Lottie version
  fr?: number; // Frame rate
  ip?: number; // In point (start frame)
  op?: number; // Out point (end frame)
  w?: number; // Width
  h?: number; // Height
  loop?: boolean; // Loop
  layers?: unknown[]; // Layers
  [key: string]: unknown;
}

/**
 * Lottie Service
 * Lottie 애니메이션 JSON 파일 처리 서비스
 *
 * 주요 기능:
 * - ✅ Lottie JSON 로드
 * - ✅ JSON 속성 수정 (속도, 크기, 프레임 범위, 배경색 등)
 * - 🚧 향후 렌더링 기능 (GIF, WebP, MP4 등)
 */
@Injectable()
export class LottieService implements IResourceService {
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
   * @param lottieKey S3 객체 키
   */
  async getOriginalResource(
    storageType: string,
    lottieKey: string,
  ): Promise<BufferResponse | null> {
    return this.getOriginalLottie(storageType, lottieKey);
  }

  /**
   * 원본 Lottie JSON 파일 가져오기 (레거시 호환)
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param filePath 파일 경로 (organizationId 포함)
   */
  async getOriginalLottie(
    storageType: string,
    filePath: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      const lottieObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );
      if (!lottieObject.Body)
        throw new Error(`Lottie 파일을 찾을 수 없습니다: ${s3Key}`);

      let lottieBuffer: Buffer;
      if (lottieObject.Body instanceof Buffer) {
        lottieBuffer = lottieObject.Body;
      } else {
        const chunks: Buffer[] = [];
        for await (const chunk of lottieObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        lottieBuffer = Buffer.concat(chunks);
      }

      this.logger.log('원본 Lottie JSON 로드 완료', {
        context: 'LottieService.getOriginalLottie',
        storageType,
        filePath,
        size: `${(lottieBuffer.length / 1024).toFixed(2)}KB`,
      });

      return { buffer: lottieBuffer, contentType: 'application/json' };
    } catch (error) {
      this.logger.logError(
        'LottieService.getOriginalLottie',
        'Lottie 파일 로드 실패',
        error as Error,
        { storageType, filePath },
      );
      return null;
    }
  }

  /**
   * 스트리밍 방식으로 원본 Lottie 가져오기
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async getOriginalResourceStream(
    storageType: string,
    lottieKey: string,
  ): Promise<StreamingResponse> {
    return this.streamingService.getResourceStream(
      'lottie',
      storageType,
      lottieKey,
      (extension) =>
        extension === 'json' ? 'application/json' : 'application/octet-stream',
    );
  }

  /**
   * S3 Pre-signed URL 생성
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async generatePresignedUrl(
    storageType: string,
    lottieKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    return this.streamingService.generatePresignedUrl(
      storageType,
      lottieKey,
      expiresIn,
    );
  }

  /**
   * Lottie 변환 처리
   * IResourceService 인터페이스 구현
   */
  transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
  ): BufferResponse {
    return this.transformLottie(
      originalBuffer,
      transformParams as LottieTransformQuery,
    );
  }

  /**
   * Lottie JSON 변환 처리 (레거시 호환)
   * Transform 파라미터에 따라 JSON 내용을 수정
   *
   * @param originalBuffer 원본 Lottie JSON 버퍼
   * @param transform 변환 파라미터
   */
  public transformLottie(
    originalBuffer: Buffer,
    transform: LottieTransformQuery,
  ): { buffer: Buffer; contentType: string } {
    try {
      // 변환 파라미터가 없으면 원본 반환
      if (!hasLottieTransform(transform)) {
        return {
          buffer: originalBuffer,
          contentType: 'application/json',
        };
      }

      // JSON 파싱
      const lottieJSON = JSON.parse(
        originalBuffer.toString('utf-8'),
      ) as LottieJSON;

      // JSON 변환 적용
      this.applyTransforms(lottieJSON, transform);

      // JSON 직렬화
      const resultBuffer = Buffer.from(JSON.stringify(lottieJSON), 'utf-8');

      this.logger.log('Lottie JSON 변환 완료', {
        context: 'LottieService.transformLottie',
        transform,
        originalSize: `${(originalBuffer.length / 1024).toFixed(2)}KB`,
        resultSize: `${(resultBuffer.length / 1024).toFixed(2)}KB`,
      });

      return { buffer: resultBuffer, contentType: 'application/json' };
    } catch (error) {
      this.logger.logError(
        'LottieService.transformLottie',
        'Lottie JSON 변환 실패',
        error as Error,
        { transform },
      );
      throw error;
    }
  }

  /**
   * Transform 파라미터를 Lottie JSON에 적용
   * @param lottieJSON Lottie JSON 객체 (참조로 수정)
   * @param transform Transform 파라미터
   */
  private applyTransforms(
    lottieJSON: LottieJSON,
    transform: LottieTransformQuery,
  ): void {
    // 1. 크기 조정 (width, height)
    if (transform.width !== undefined) {
      lottieJSON.w = transform.width;
    }
    if (transform.height !== undefined) {
      lottieJSON.h = transform.height;
    }

    // 2. 속도 조정 (speed)
    // Frame rate를 곱하여 속도 변경
    if (transform.speed !== undefined && lottieJSON.fr !== undefined) {
      lottieJSON.fr = lottieJSON.fr * transform.speed;
    }

    // 3. 루프 설정 (loop)
    if (transform.loop !== undefined) {
      lottieJSON.loop = transform.loop;
    }

    // 4. 프레임 범위 조정 (start, end)
    if (transform.start !== undefined) {
      lottieJSON.ip = transform.start;
    }
    if (transform.end !== undefined) {
      lottieJSON.op = transform.end;
    }

    // 5. 배경색 추가 (background)
    if (transform.background !== undefined) {
      this.addBackgroundLayer(lottieJSON, transform.background);
    }

    // autoplay와 quality는 JSON에 저장하지 않음
    // - autoplay: 클라이언트 설정
    // - quality: 렌더링 시에만 사용
  }

  /**
   * Solid 배경 레이어를 Lottie JSON에 추가
   * @param lottieJSON Lottie JSON 객체 (참조로 수정)
   * @param hexColor 16진수 색상 (예: "FFFFFF", "FF0000")
   */
  private addBackgroundLayer(lottieJSON: LottieJSON, hexColor: string): void {
    // 16진수 색상을 RGB 0.0~1.0 범위로 변환
    let r = 0,
      g = 0,
      b = 0;

    if (hexColor.length === 3) {
      // 3자리 hex (예: "FFF")
      r = parseInt(hexColor[0] + hexColor[0], 16) / 255;
      g = parseInt(hexColor[1] + hexColor[1], 16) / 255;
      b = parseInt(hexColor[2] + hexColor[2], 16) / 255;
    } else if (hexColor.length === 6) {
      // 6자리 hex (예: "FFFFFF")
      r = parseInt(hexColor.substring(0, 2), 16) / 255;
      g = parseInt(hexColor.substring(2, 4), 16) / 255;
      b = parseInt(hexColor.substring(4, 6), 16) / 255;
    }

    // Solid 배경 레이어 생성
    const backgroundLayer = {
      ty: 1, // Layer type: Solid
      nm: 'Background', // Layer name
      sc: hexColor.toUpperCase(), // Solid color hex
      sw: lottieJSON.w || 100, // Width
      sh: lottieJSON.h || 100, // Height
      ind: -1, // Index (맨 뒤)
      ks: {
        // Transform properties
        o: { a: 0, k: 100 }, // Opacity
        r: { a: 0, k: 0 }, // Rotation
        p: { a: 0, k: [0, 0, 0] }, // Position
        a: { a: 0, k: [0, 0, 0] }, // Anchor
        s: { a: 0, k: [100, 100, 100] }, // Scale
      },
      ao: 0, // Auto-orient
      ip: lottieJSON.ip || 0, // In point
      op: lottieJSON.op || 100, // Out point
      st: 0, // Start time
      bm: 0, // Blend mode
      sr: 1, // Time stretch
      colors: [r, g, b], // RGB normalized
    };

    // 레이어 배열이 없으면 생성
    if (!lottieJSON.layers) {
      lottieJSON.layers = [];
    }

    // 배경 레이어를 맨 뒤에 추가 (렌더링 순서상 맨 뒤가 배경)
    lottieJSON.layers.push(backgroundLayer);
  }
}

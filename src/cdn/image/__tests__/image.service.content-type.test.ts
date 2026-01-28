import Sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageService } from '../image.service';

/**
 * ImageService Content-Type 검증 테스트
 *
 * 테스트 목적:
 * - format 변환 시 올바른 MIME 타입(Content-Type)이 반환되는지 검증
 * - 각 format(webp, jpeg, png, avif)에 대해 정확한 MIME 타입 확인
 * - auto format의 경우 Accept 헤더에 따른 적절한 MIME 타입 반환 검증
 */

describe('ImageService - Content-Type 검증', () => {
  let imageService: ImageService;
  let testImageBuffer: Buffer;
  let mockS3Service: any;
  let mockCloudfrontService: any;
  let mockConfigService: any;
  let mockLoggerService: any;

  beforeEach(async () => {
    // 테스트용 간단한 PNG 이미지 생성 (100x100 빨간색)
    testImageBuffer = await Sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    // Mock 서비스들 생성
    mockS3Service = {
      getObject: vi.fn(),
      getObjectWithCredentials: vi.fn(),
    } as any;

    mockCloudfrontService = {
      fetchImage: vi.fn(),
    } as any;

    const mockPathResolverService = {
      buildS3KeyByStorageType: vi.fn(),
      parseCdnPath: vi.fn(),
      buildS3Key: vi.fn(),
      extractS3KeyFromCdnRequest: vi.fn(),
    } as any;

    mockConfigService = {
      get: vi.fn(),
    } as any;

    mockLoggerService = {
      log: vi.fn(),
      logError: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    } as any;

    // ImageService를 수동으로 인스턴스화
    imageService = new ImageService(
      mockS3Service,
      mockCloudfrontService,
      mockPathResolverService,
      mockConfigService,
      mockLoggerService,
    );
  });

  describe('format 변환 시 올바른 MIME 타입 반환', () => {
    it('webp 변환 시 Content-Type은 image/webp이어야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'webp', width: 50 },
      );

      expect(result.contentType).toBe('image/webp');
      expect(result.isOriginal).toBe(false);
    });

    it('jpeg 변환 시 Content-Type은 image/jpeg이어야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'jpeg', width: 50 },
      );

      expect(result.contentType).toBe('image/jpeg');
      expect(result.isOriginal).toBe(false);
    });

    it('jpg 변환 시 Content-Type은 image/jpeg이어야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'jpg', width: 50 },
      );

      expect(result.contentType).toBe('image/jpeg');
      expect(result.isOriginal).toBe(false);
    });

    it('png 변환 시 Content-Type은 image/png이어야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/jpeg' },
        { format: 'png', width: 50 },
      );

      expect(result.contentType).toBe('image/png');
      expect(result.isOriginal).toBe(false);
    });

    it('avif 변환 시 Content-Type은 image/avif이어야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'avif', width: 50 },
      );

      expect(result.contentType).toBe('image/avif');
      expect(result.isOriginal).toBe(false);
    });
  });

  describe('auto format의 Accept 헤더 기반 MIME 타입', () => {
    it('Accept 헤더에 image/avif가 있으면 Content-Type은 image/avif이어야 함', async () => {
      const mockRequest = {
        headers: {
          accept: 'image/avif,image/webp,image/png,*/*',
        },
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'auto', width: 50 },
      );

      expect(result.contentType).toBe('image/avif');
      expect(result.isOriginal).toBe(false);
    });

    it('Accept 헤더에 image/webp만 있으면 Content-Type은 image/webp이어야 함', async () => {
      const mockRequest = {
        headers: {
          accept: 'image/webp,image/png,*/*',
        },
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'auto', width: 50 },
      );

      expect(result.contentType).toBe('image/webp');
      expect(result.isOriginal).toBe(false);
    });

    it('Accept 헤더에 특별한 format이 없으면 Content-Type은 원본 포맷을 유지해야 함', async () => {
      const mockRequest = {
        headers: {
          accept: 'image/png,*/*',
        },
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'auto', width: 50 },
      );

      expect(result.contentType).toBe('image/png');
      expect(result.isOriginal).toBe(false);
    });

    it('Accept 헤더가 없으면 Content-Type은 원본 포맷을 유지해야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'auto', width: 50 },
      );

      expect(result.contentType).toBe('image/png');
      expect(result.isOriginal).toBe(false);
    });
  });

  describe('format 지정 없을 때 원본 Content-Type 유지', () => {
    it('format 파라미터가 없으면 원본 Content-Type을 유지해야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { width: 50 },
      );

      expect(result.contentType).toBe('image/png');
      expect(result.isOriginal).toBe(false);
    });
  });

  describe('quality 파라미터와 함께 사용', () => {
    it('webp + quality 조합 시 Content-Type은 image/webp이어야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'webp', quality: 90, width: 50 },
      );

      expect(result.contentType).toBe('image/webp');
      expect(result.isOriginal).toBe(false);
    });

    it('jpeg + quality 조합 시 Content-Type은 image/jpeg이어야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        { format: 'jpeg', quality: 85, width: 50 },
      );

      expect(result.contentType).toBe('image/jpeg');
      expect(result.isOriginal).toBe(false);
    });
  });

  describe('변환 실패 시 원본 Content-Type 반환', () => {
    it('변환 파라미터가 없으면 원본을 반환하고 isOriginal이 true여야 함', async () => {
      const mockRequest = {
        headers: {},
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: testImageBuffer, contentType: 'image/png' },
        {},
      );

      expect(result.contentType).toBe('image/png');
      expect(result.isOriginal).toBe(true);
    });
  });

  describe('format:auto - 애니메이션 GIF 최적화', () => {
    let staticGifBuffer: Buffer;

    beforeEach(async () => {
      // 정적 GIF (1 프레임)
      staticGifBuffer = await Sharp({
        create: {
          width: 50,
          height: 50,
          channels: 4,
          background: { r: 0, g: 0, b: 255, alpha: 1 },
        },
      })
        .gif()
        .toBuffer();
    });

    it('정적 GIF + AVIF 지원 브라우저 → AVIF로 변환해야 함', async () => {
      const mockRequest = {
        headers: { accept: 'image/avif,image/webp,*/*' },
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: staticGifBuffer, contentType: 'image/gif' },
        { format: 'auto', width: 30 },
      );

      expect(result.contentType).toBe('image/avif');
      expect(result.isOriginal).toBe(false);
    });

    it('정적 GIF + WebP만 지원 브라우저 → WebP로 변환해야 함', async () => {
      const mockRequest = {
        headers: { accept: 'image/webp,*/*' },
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: staticGifBuffer, contentType: 'image/gif' },
        { format: 'auto', width: 30 },
      );

      expect(result.contentType).toBe('image/webp');
      expect(result.isOriginal).toBe(false);
    });

    it('정적 GIF + 모던 포맷 미지원 브라우저 → 원본 GIF 유지해야 함', async () => {
      const mockRequest = {
        headers: { accept: 'image/jpeg,image/png,*/*' },
      } as any;

      const result = await imageService.transformImage(
        mockRequest,
        { buffer: staticGifBuffer, contentType: 'image/gif' },
        { format: 'auto', width: 30 },
      );

      expect(result.contentType).toBe('image/gif');
      expect(result.isOriginal).toBe(false);
    });
  });
});

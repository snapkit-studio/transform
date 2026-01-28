import { CloudfrontService } from '@/infrastructure/aws/cloudfront.service';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageService } from '../image.service';

describe('ImageService', () => {
  let service: ImageService;

  const mockS3Service = {
    getObject: vi.fn(),
  };

  const mockCloudfrontService = {
    invalidateCache: vi.fn(),
  };

  const mockConfigService = {
    get: vi.fn((key: string) => {
      const config: Record<string, string> = {
        AWS_S3_BUCKET: 'test-bucket',
        AWS_S3_REGION: 'us-east-1',
      };
      return config[key];
    }),
  };

  const mockLoggerService = {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImageService,
        {
          provide: S3Service,
          useValue: mockS3Service,
        },
        {
          provide: CloudfrontService,
          useValue: mockCloudfrontService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: LoggerService,
          useValue: mockLoggerService,
        },
      ],
    }).compile();

    service = module.get<ImageService>(ImageService);
  });

  describe('getContentTypeFromFormat', () => {
    it('jpeg 포맷을 image/jpeg MIME 타입으로 변환해야 함', () => {
      const serviceAny = service as any;
      const result = serviceAny.getContentTypeFromFormat('jpeg');
      expect(result).toBe('image/jpeg');
    });

    it('jpg 포맷을 image/jpeg MIME 타입으로 변환해야 함', () => {
      const serviceAny = service as any;
      const result = serviceAny.getContentTypeFromFormat('jpg');
      expect(result).toBe('image/jpeg');
    });

    it('png 포맷을 image/png MIME 타입으로 변환해야 함', () => {
      const serviceAny = service as any;
      const result = serviceAny.getContentTypeFromFormat('png');
      expect(result).toBe('image/png');
    });

    it('webp 포맷을 image/webp MIME 타입으로 변환해야 함', () => {
      const serviceAny = service as any;
      const result = serviceAny.getContentTypeFromFormat('webp');
      expect(result).toBe('image/webp');
    });

    it('avif 포맷을 image/avif MIME 타입으로 변환해야 함', () => {
      const serviceAny = service as any;
      const result = serviceAny.getContentTypeFromFormat('avif');
      expect(result).toBe('image/avif');
    });

    it('gif 포맷을 image/gif MIME 타입으로 변환해야 함', () => {
      const serviceAny = service as any;
      const result = serviceAny.getContentTypeFromFormat('gif');
      expect(result).toBe('image/gif');
    });

    it('알 수 없는 포맷은 기본값으로 image/jpeg를 반환해야 함', () => {
      const serviceAny = service as any;
      const unknownFormats = ['unknown', 'bmp', 'ico', '', 'invalid'];

      unknownFormats.forEach((format) => {
        const result = serviceAny.getContentTypeFromFormat(format);
        expect(result).toBe('image/jpeg');
      });
    });

    it('반환 타입이 image/* 형식의 문자열이어야 함', () => {
      const serviceAny = service as any;
      const formats = ['jpeg', 'png', 'webp', 'avif', 'gif'];

      formats.forEach((format) => {
        const result = serviceAny.getContentTypeFromFormat(format);
        expect(result).toMatch(/^image\//);
      });
    });
  });

  describe('validateTransformParams', () => {
    it('DPR을 고려한 width 제한이 올바르게 적용되어야 함', () => {
      const serviceAny = service as any;

      // DPR 2.0, width 3000 → 실제 6000px (제한: 16384)
      const result = serviceAny.validateTransformParams({
        width: 3000,
        dpr: 2.0,
      });

      // 실제 width는 6000 < 16384이므로 제한 없이 3000 유지
      expect(result.width).toBe(3000);
    });

    it('DPR을 고려한 height 제한이 올바르게 적용되어야 함', () => {
      const serviceAny = service as any;

      // DPR 3.0, height 2000 → 실제 6000px (제한: 16384)
      const result = serviceAny.validateTransformParams({
        height: 2000,
        dpr: 3.0,
      });

      // 실제 height는 6000 < 16384이므로 제한 없이 2000 유지
      expect(result.height).toBe(2000);
    });

    it('DPR 값이 1.0 ~ 4.0 범위로 제한되어야 함', () => {
      const serviceAny = service as any;

      // 0.5 → 1.0으로 제한
      const result1 = serviceAny.validateTransformParams({ dpr: 0.5 });
      expect(result1.dpr).toBe(1.0);

      // 5.0 → 4.0으로 제한
      const result2 = serviceAny.validateTransformParams({ dpr: 5.0 });
      expect(result2.dpr).toBe(4.0);

      // 2.5 → 유지
      const result3 = serviceAny.validateTransformParams({ dpr: 2.5 });
      expect(result3.dpr).toBe(2.5);
    });

    it('blur 값이 20 이하로 제한되어야 함', () => {
      const serviceAny = service as any;

      const result = serviceAny.validateTransformParams({ blur: 50 });
      expect(result.blur).toBe(20);
    });

    it('rotation 각도가 360도 미만으로 정규화되어야 함', () => {
      const serviceAny = service as any;

      // 450도 → 90도
      const result1 = serviceAny.validateTransformParams({ rotation: 450 });
      expect(result1.rotation).toBe(90);

      // 720도 → 0도
      const result2 = serviceAny.validateTransformParams({ rotation: 720 });
      expect(result2.rotation).toBe(0);
    });

    it('quality 값이 1 ~ 100 범위로 제한되어야 함', () => {
      const serviceAny = service as any;

      // 150 → 100으로 제한
      const result1 = serviceAny.validateTransformParams({ quality: 150 });
      expect(result1.quality).toBe(100);

      // 85 → 유지
      const result2 = serviceAny.validateTransformParams({ quality: 85 });
      expect(result2.quality).toBe(85);

      // 1 → 유지
      const result3 = serviceAny.validateTransformParams({ quality: 1 });
      expect(result3.quality).toBe(1);
    });
  });
});

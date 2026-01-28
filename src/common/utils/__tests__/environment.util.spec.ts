import { ResourceType } from '@/common/types/cdn.types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  getOriginalReturnReason,
  isProduction,
  isTransformableInCurrentEnv,
} from '../environment.util';

describe('Environment Util', () => {
  const originalEnv = process.env.ENVIRONMENT;

  afterEach(() => {
    // 각 테스트 후 원래 환경 복원
    process.env.ENVIRONMENT = originalEnv;
  });

  describe('isProduction', () => {
    it('ENVIRONMENT=production일 때 true를 반환해야 함', () => {
      process.env.ENVIRONMENT = 'production';
      expect(isProduction()).toBe(true);
    });

    it('ENVIRONMENT=development일 때 false를 반환해야 함', () => {
      process.env.ENVIRONMENT = 'development';
      expect(isProduction()).toBe(false);
    });

    it('ENVIRONMENT=test일 때 false를 반환해야 함', () => {
      process.env.ENVIRONMENT = 'test';
      expect(isProduction()).toBe(false);
    });

    it('ENVIRONMENT가 설정되지 않았을 때 false를 반환해야 함', () => {
      delete process.env.ENVIRONMENT;
      expect(isProduction()).toBe(false);
    });
  });

  describe('isTransformableInCurrentEnv', () => {
    describe('개발 환경', () => {
      beforeEach(() => {
        process.env.ENVIRONMENT = 'development';
      });

      it('IMAGE 타입에 대해 true를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.IMAGE)).toBe(true);
      });

      it('AUDIO 타입에 대해 true를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.AUDIO)).toBe(true);
      });

      it('VIDEO 타입에 대해 true를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.VIDEO)).toBe(true);
      });

      it('DOCUMENT 타입에 대해 true를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.DOCUMENT)).toBe(true);
      });

      it('FONT 타입에 대해 true를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.FONT)).toBe(true);
      });

      it('LOTTIE 타입에 대해 true를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.LOTTIE)).toBe(true);
      });

      it('SPREADSHEET 타입에 대해 true를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.SPREADSHEET)).toBe(
          true,
        );
      });
    });

    describe('프로덕션 환경', () => {
      beforeEach(() => {
        process.env.ENVIRONMENT = 'production';
      });

      it('IMAGE 타입에 대해 true를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.IMAGE)).toBe(true);
      });

      it('AUDIO 타입에 대해 false를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.AUDIO)).toBe(false);
      });

      it('VIDEO 타입에 대해 false를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.VIDEO)).toBe(false);
      });

      it('DOCUMENT 타입에 대해 false를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.DOCUMENT)).toBe(false);
      });

      it('FONT 타입에 대해 false를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.FONT)).toBe(false);
      });

      it('LOTTIE 타입에 대해 false를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.LOTTIE)).toBe(false);
      });

      it('SPREADSHEET 타입에 대해 false를 반환해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.SPREADSHEET)).toBe(
          false,
        );
      });
    });
  });

  describe('getOriginalReturnReason', () => {
    it('프로덕션 환경일 때 "production-non-image-type"을 반환해야 함', () => {
      process.env.ENVIRONMENT = 'production';
      expect(getOriginalReturnReason()).toBe('production-non-image-type');
    });

    it('개발 환경일 때 "development-passthrough"를 반환해야 함', () => {
      process.env.ENVIRONMENT = 'development';
      expect(getOriginalReturnReason()).toBe('development-passthrough');
    });

    it('테스트 환경일 때 "development-passthrough"를 반환해야 함', () => {
      process.env.ENVIRONMENT = 'test';
      expect(getOriginalReturnReason()).toBe('development-passthrough');
    });
  });
});

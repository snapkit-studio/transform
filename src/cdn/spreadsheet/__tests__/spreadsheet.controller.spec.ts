import { ResourceType } from '@/common/types/cdn.types';
import {
  getOriginalReturnReason,
  isTransformableInCurrentEnv,
} from '@/common/utils/environment.util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

describe('SpreadsheetController - 환경별 동작', () => {
  const originalEnv = process.env.ENVIRONMENT;

  afterEach(() => {
    process.env.ENVIRONMENT = originalEnv;
  });

  describe('환경 유틸리티 동작 확인', () => {
    describe('개발 환경', () => {
      beforeEach(() => {
        process.env.ENVIRONMENT = 'development';
      });

      it('SPREADSHEET 타입이 변환 가능해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.SPREADSHEET)).toBe(
          true,
        );
      });

      it('원본 반환 사유가 development-passthrough여야 함', () => {
        expect(getOriginalReturnReason()).toBe('development-passthrough');
      });
    });

    describe('프로덕션 환경', () => {
      beforeEach(() => {
        process.env.ENVIRONMENT = 'production';
      });

      it('SPREADSHEET 타입이 변환 불가능해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.SPREADSHEET)).toBe(
          false,
        );
      });

      it('원본 반환 사유가 production-non-image-type이어야 함', () => {
        expect(getOriginalReturnReason()).toBe('production-non-image-type');
      });

      it('IMAGE 타입은 변환 가능해야 함', () => {
        expect(isTransformableInCurrentEnv(ResourceType.IMAGE)).toBe(true);
      });
    });
  });

  describe('환경별 분기 로직 검증', () => {
    it('프로덕션 환경에서 SPREADSHEET 타입은 원본 반환 경로를 따라야 함', () => {
      process.env.ENVIRONMENT = 'production';

      const shouldTransform = isTransformableInCurrentEnv(
        ResourceType.SPREADSHEET,
      );
      const reason = getOriginalReturnReason();

      expect(shouldTransform).toBe(false);
      expect(reason).toBe('production-non-image-type');
    });

    it('개발 환경에서 SPREADSHEET 타입은 변환 경로를 따라야 함', () => {
      process.env.ENVIRONMENT = 'development';

      const shouldTransform = isTransformableInCurrentEnv(
        ResourceType.SPREADSHEET,
      );

      expect(shouldTransform).toBe(true);
    });
  });
});

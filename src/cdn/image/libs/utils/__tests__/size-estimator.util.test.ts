import type { ImageTransformParams } from '@/libs/types/image-transform.types';
import type {
  OriginalImageMetadata,
  PreProcessOptimizationParams,
} from '../../types/pre-process-params.types';
import { describe, expect, it } from 'vitest';
import {
  extractPreProcessParams,
  estimateOutputSize,
  canOptimizeWithPreProcess,
} from '../size-estimator.util';

describe('SizeEstimator', () => {
  describe('extractPreProcessParams', () => {
    it('리사이즈 파라미터가 있으면 추출해야 함', () => {
      const params: ImageTransformParams = { width: 800, height: 600 };
      const result = extractPreProcessParams(params);

      expect(result.hasPreProcessParams).toBe(true);
      expect(result.canOptimize).toBe(true);
      expect(result.params.resize).toEqual({
        width: 800,
        height: 600,
        fit: undefined,
      });
    });

    it('width만 있어도 추출해야 함', () => {
      const params: ImageTransformParams = { width: 500 };
      const result = extractPreProcessParams(params);

      expect(result.hasPreProcessParams).toBe(true);
      expect(result.params.resize?.width).toBe(500);
      expect(result.params.resize?.height).toBeUndefined();
    });

    it('extract 파라미터가 있으면 추출해야 함', () => {
      const params: ImageTransformParams = {
        extract: { x: 10, y: 20, width: 50, height: 50 },
      };
      const result = extractPreProcessParams(params);

      expect(result.hasPreProcessParams).toBe(true);
      expect(result.params.extract).toEqual({
        x: 10,
        y: 20,
        width: 50,
        height: 50,
      });
    });

    it('선처리 파라미터가 없으면 hasPreProcessParams가 false여야 함', () => {
      const params: ImageTransformParams = {
        format: 'webp',
        quality: 80,
        blur: 5,
      };
      const result = extractPreProcessParams(params);

      expect(result.hasPreProcessParams).toBe(false);
      expect(result.canOptimize).toBe(false);
      expect(result.reason).toBe('no-pre-process-params');
    });

    it('dpr은 선처리 파라미터로 추출하지 않아야 함', () => {
      const params: ImageTransformParams = { dpr: 2 };
      const result = extractPreProcessParams(params);

      expect(result.hasPreProcessParams).toBe(false);
      expect(result.params.resize).toBeUndefined();
    });

    it('복합 파라미터에서 선처리 파라미터만 추출해야 함', () => {
      const params: ImageTransformParams = {
        width: 800,
        format: 'webp',
        quality: 80,
        extract: { x: 0, y: 0, width: 50, height: 50 },
        blur: 5,
      };
      const result = extractPreProcessParams(params);

      expect(result.hasPreProcessParams).toBe(true);
      expect(result.params.resize).toBeDefined();
      expect(result.params.extract).toBeDefined();
    });
  });

  describe('estimateOutputSize', () => {
    const defaultMetadata: OriginalImageMetadata = {
      fileSize: 100 * 1024 * 1024, // 100MB
      width: 3000,
      height: 3000,
      frameCount: 1,
    };

    it('리사이즈로 크기가 감소해야 함', () => {
      const preProcessParams: PreProcessOptimizationParams = {
        resize: { width: 500, height: 500 },
      };

      const result = estimateOutputSize(
        defaultMetadata,
        preProcessParams,
        50 * 1024 * 1024, // 50MB 임계값
        1.3,
      );

      // 3000x3000 → 500x500 = 약 2.8% 크기
      expect(result.reductionRatio).toBeLessThan(0.1);
      expect(result.estimatedBytes).toBeLessThan(10 * 1024 * 1024);
      expect(result.isWithinBufferThreshold).toBe(true);
    });

    it('width만 지정하면 비율 유지하며 크기 계산해야 함', () => {
      const preProcessParams: PreProcessOptimizationParams = {
        resize: { width: 500 },
      };

      const result = estimateOutputSize(
        defaultMetadata,
        preProcessParams,
        50 * 1024 * 1024,
        1.3,
      );

      // 3000x3000 → 500x500 (비율 유지)
      expect(result.reductionRatio).toBeLessThan(0.1);
      expect(result.isWithinBufferThreshold).toBe(true);
    });

    it('extract로 영역 추출 시 크기가 감소해야 함', () => {
      const preProcessParams: PreProcessOptimizationParams = {
        extract: { x: 0, y: 0, width: 50, height: 50 }, // 50% x 50% = 25%
      };

      const result = estimateOutputSize(
        defaultMetadata,
        preProcessParams,
        50 * 1024 * 1024,
        1.3,
      );

      // 원본의 25% 영역 추출
      expect(result.reductionRatio).toBeCloseTo(0.25, 1);
      expect(result.estimatedBytes).toBeLessThan(30 * 1024 * 1024);
    });

    it('선처리 파라미터가 없으면 원본 크기를 반환해야 함', () => {
      const preProcessParams: PreProcessOptimizationParams = {};

      const result = estimateOutputSize(
        defaultMetadata,
        preProcessParams,
        50 * 1024 * 1024,
        1.3,
      );

      expect(result.reductionRatio).toBe(1);
      expect(result.estimatedBytes).toBe(defaultMetadata.fileSize);
    });

    it('원본보다 큰 리사이즈는 원본 크기를 유지해야 함', () => {
      const preProcessParams: PreProcessOptimizationParams = {
        resize: { width: 5000, height: 5000 },
      };

      const result = estimateOutputSize(
        defaultMetadata,
        preProcessParams,
        50 * 1024 * 1024,
        1.3,
      );

      // 업스케일 방지: 원본 크기 유지
      expect(result.reductionRatio).toBe(1);
    });

    it('안전 마진이 적용되어야 함', () => {
      const preProcessParams: PreProcessOptimizationParams = {
        resize: { width: 1500, height: 1500 }, // 50% 크기
      };

      const result = estimateOutputSize(
        defaultMetadata,
        preProcessParams,
        50 * 1024 * 1024, // 50MB 임계값
        1.3, // 30% 안전 마진
      );

      // 예상 크기: 100MB * 0.25 = 25MB
      // 조정된 임계값: 50MB / 1.3 ≈ 38.5MB
      expect(result.estimatedBytes).toBeLessThan(38.5 * 1024 * 1024);
      expect(result.isWithinBufferThreshold).toBe(true);
    });
  });

  describe('canOptimizeWithPreProcess', () => {
    const defaultMetadata: OriginalImageMetadata = {
      fileSize: 80 * 1024 * 1024, // 80MB
      width: 3000,
      height: 3000,
      frameCount: 1,
    };

    it('리사이즈로 임계값 이하가 되면 최적화 가능해야 함', () => {
      const params: ImageTransformParams = { width: 500 };

      const result = canOptimizeWithPreProcess(
        params,
        defaultMetadata,
        50 * 1024 * 1024, // 50MB 임계값
        150 * 1024 * 1024, // 150MB 최대 입력
        1.3,
      );

      expect(result.canOptimize).toBe(true);
      expect(result.estimation).not.toBeNull();
      expect(result.estimation?.isWithinBufferThreshold).toBe(true);
    });

    it('선처리 파라미터가 없으면 최적화 불가해야 함', () => {
      const params: ImageTransformParams = { format: 'webp', quality: 80 };

      const result = canOptimizeWithPreProcess(
        params,
        defaultMetadata,
        50 * 1024 * 1024,
        150 * 1024 * 1024,
        1.3,
      );

      expect(result.canOptimize).toBe(false);
      expect(result.reason).toContain('No pre-process optimization params');
    });

    it('입력 크기가 최대치를 초과하면 최적화 불가해야 함', () => {
      const largeMetadata: OriginalImageMetadata = {
        fileSize: 200 * 1024 * 1024, // 200MB
        width: 5000,
        height: 5000,
        frameCount: 1,
      };

      const params: ImageTransformParams = { width: 500 };

      const result = canOptimizeWithPreProcess(
        params,
        largeMetadata,
        50 * 1024 * 1024,
        150 * 1024 * 1024, // 150MB 최대 입력
        1.3,
      );

      expect(result.canOptimize).toBe(false);
      expect(result.reason).toContain('exceeds max input size');
    });

    it('예상 크기가 임계값을 초과하면 최적화 불가해야 함', () => {
      const params: ImageTransformParams = { width: 2500 }; // 작은 리사이즈

      const result = canOptimizeWithPreProcess(
        params,
        defaultMetadata,
        50 * 1024 * 1024,
        150 * 1024 * 1024,
        1.3,
      );

      // 3000 → 2500은 큰 감소가 아님
      expect(result.canOptimize).toBe(false);
      expect(result.reason).toContain('exceeds buffer threshold');
    });

    it('extract와 resize 조합도 처리해야 함', () => {
      const params: ImageTransformParams = {
        width: 800,
        extract: { x: 0, y: 0, width: 50, height: 50 },
      };

      const result = canOptimizeWithPreProcess(
        params,
        defaultMetadata,
        50 * 1024 * 1024,
        150 * 1024 * 1024,
        1.3,
      );

      expect(result.canOptimize).toBe(true);
      expect(result.analysis.hasPreProcessParams).toBe(true);
    });
  });
});

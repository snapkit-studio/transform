import type { ImageTransformParams } from '@/libs/types/image-transform.types';
import { describe, expect, it } from 'vitest';
import {
  BUFFER_REQUIRED_PARAMS,
  VIDEO_FORMATS,
  classifyTransformParams,
} from '../transform-classifier.util';

describe('TransformClassifier', () => {
  describe('classifyTransformParams', () => {
    describe('스트리밍 가능 변환 분류', () => {
      it('리사이즈만 있는 경우 스트리밍 가능으로 분류해야 함', () => {
        const params: ImageTransformParams = { width: 800, height: 600 };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(true);
        expect(result.streamableParams).toEqual({ width: 800, height: 600 });
        expect(result.bufferRequiredParams).toEqual({});
        expect(result.reason).toBeUndefined();
      });

      it('포맷 변환만 있는 경우 스트리밍 가능으로 분류해야 함', () => {
        const params: ImageTransformParams = { format: 'webp', quality: 80 };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(true);
        expect(result.streamableParams).toEqual({
          format: 'webp',
          quality: 80,
        });
        expect(result.bufferRequiredParams).toEqual({});
      });

      it('시각 효과(blur, rotation, grayscale)는 스트리밍 가능해야 함', () => {
        const params: ImageTransformParams = {
          blur: 5,
          rotation: 90,
          grayscale: true,
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(true);
        expect(result.streamableParams).toEqual({
          blur: 5,
          rotation: 90,
          grayscale: true,
        });
      });

      it('flip, flop은 스트리밍 가능해야 함', () => {
        const params: ImageTransformParams = { flip: true, flop: true };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(true);
        expect(result.streamableParams).toEqual({ flip: true, flop: true });
      });

      it('fit, dpr은 스트리밍 가능해야 함', () => {
        const params: ImageTransformParams = {
          width: 800,
          fit: 'cover',
          dpr: 2,
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(true);
        expect(result.streamableParams).toEqual({
          width: 800,
          fit: 'cover',
          dpr: 2,
        });
      });

      it('loop, delay는 스트리밍 가능해야 함 (애니메이션 공통 설정)', () => {
        const params: ImageTransformParams = {
          format: 'gif',
          loop: 0,
          delay: 100,
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(true);
        expect(result.streamableParams).toEqual({
          format: 'gif',
          loop: 0,
          delay: 100,
        });
      });
    });

    describe('스트리밍 불가능 변환 분류', () => {
      it('extract가 있는 경우 스트리밍 불가능으로 분류해야 함', () => {
        const params: ImageTransformParams = {
          extract: { x: 10, y: 10, width: 100, height: 100 },
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.bufferRequiredParams).toEqual({
          extract: { x: 10, y: 10, width: 100, height: 100 },
        });
        expect(result.reason).toContain('extract');
      });

      it('colors가 있는 경우 스트리밍 불가능으로 분류해야 함', () => {
        const params: ImageTransformParams = { format: 'gif', colors: 64 };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.streamableParams).toEqual({ format: 'gif' });
        expect(result.bufferRequiredParams).toEqual({ colors: 64 });
      });

      it('dither가 있는 경우 스트리밍 불가능으로 분류해야 함', () => {
        const params: ImageTransformParams = { format: 'gif', dither: 0.5 };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.bufferRequiredParams).toEqual({ dither: 0.5 });
      });

      it('format:mp4는 스트리밍 불가능으로 분류해야 함 (GIF → Video)', () => {
        const params: ImageTransformParams = { format: 'mp4' };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.bufferRequiredParams).toEqual({ format: 'mp4' });
        expect(result.reason).toContain('format');
      });

      it('format:webm은 스트리밍 불가능으로 분류해야 함 (GIF → Video)', () => {
        const params: ImageTransformParams = { format: 'webm' };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.bufferRequiredParams).toEqual({ format: 'webm' });
      });

      it('비디오 포맷 + 크기 파라미터 조합은 크기가 스트리밍 가능으로 분류해야 함', () => {
        const params: ImageTransformParams = {
          width: 800,
          height: 600,
          format: 'mp4',
          quality: 85,
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.streamableParams).toEqual({
          width: 800,
          height: 600,
          quality: 85,
        });
        expect(result.bufferRequiredParams).toEqual({ format: 'mp4' });
        expect(result.hasStreamableParams).toBe(true);
      });
    });

    describe('혼합 변환 분류', () => {
      it('스트리밍 가능 + 불가능 혼합 시 부분 스트리밍으로 분류해야 함', () => {
        const params: ImageTransformParams = {
          width: 800,
          format: 'webp',
          extract: { x: 0, y: 0, width: 100, height: 100 },
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.streamableParams).toEqual({ width: 800, format: 'webp' });
        expect(result.bufferRequiredParams).toEqual({
          extract: { x: 0, y: 0, width: 100, height: 100 },
        });
        expect(result.hasStreamableParams).toBe(true);
      });

      it('여러 버퍼 필수 파라미터가 있는 경우 reason에 모두 포함해야 함', () => {
        const params: ImageTransformParams = {
          colors: 64,
          dither: 0.5,
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.reason).toContain('colors');
        expect(result.reason).toContain('dither');
      });
    });

    describe('엣지 케이스', () => {
      it('빈 파라미터는 스트리밍 불가능으로 분류해야 함 (변환 없음)', () => {
        const params: ImageTransformParams = {};
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.streamableParams).toEqual({});
        expect(result.bufferRequiredParams).toEqual({});
        expect(result.hasStreamableParams).toBe(false);
      });

      it('undefined 값은 무시해야 함', () => {
        const params: ImageTransformParams = {
          width: 800,
          height: undefined,
          extract: undefined,
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(true);
        expect(result.streamableParams).toEqual({ width: 800 });
        expect(result.bufferRequiredParams).toEqual({});
      });

      it('false 값은 무시해야 함', () => {
        const params: ImageTransformParams = {
          grayscale: false,
          flip: false,
        };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(false);
        expect(result.streamableParams).toEqual({});
        expect(result.hasStreamableParams).toBe(false);
      });

      it('0 값은 유효한 값으로 처리해야 함 (loop=0은 무한 반복)', () => {
        const params: ImageTransformParams = { loop: 0 };
        const result = classifyTransformParams(params);

        expect(result.isStreamable).toBe(true);
        expect(result.streamableParams).toEqual({ loop: 0 });
      });
    });
  });

  describe('BUFFER_REQUIRED_PARAMS 상수', () => {
    it('모든 버퍼 필수 파라미터가 정의되어 있어야 함', () => {
      expect(BUFFER_REQUIRED_PARAMS).toContain('extract');
      expect(BUFFER_REQUIRED_PARAMS).toContain('colors');
      expect(BUFFER_REQUIRED_PARAMS).toContain('dither');
    });

    it('3개의 버퍼 필수 파라미터가 있어야 함', () => {
      expect(BUFFER_REQUIRED_PARAMS).toHaveLength(3);
    });
  });

  describe('VIDEO_FORMATS 상수', () => {
    it('비디오 포맷이 정의되어 있어야 함', () => {
      expect(VIDEO_FORMATS).toContain('mp4');
      expect(VIDEO_FORMATS).toContain('webm');
    });

    it('2개의 비디오 포맷이 있어야 함', () => {
      expect(VIDEO_FORMATS).toHaveLength(2);
    });
  });
});

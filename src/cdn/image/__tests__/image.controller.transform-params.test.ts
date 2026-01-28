import { describe, it, expect } from 'vitest';

/**
 * ImageController의 parseTransformParams 메서드 테스트
 *
 * 테스트 목적:
 * - transform 쿼리 파라미터를 올바르게 파싱하는지 검증
 * - 다양한 변환 옵션 형식을 지원하는지 확인
 * - 잘못된 형식에 대한 에러 처리 검증
 */

// ImageController 클래스의 private 메서드를 테스트하기 위해
// 파싱 로직을 추출한 함수
function parseTransformParams(query: { transform?: string }): {
  width?: number;
  height?: number;
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside';
  rotation?: number;
  blur?: number;
  grayscale?: boolean;
  flip?: boolean;
  flop?: boolean;
  format?: 'jpeg' | 'jpg' | 'png' | 'webp' | 'avif';
  extract?: { x: number; y: number; width: number; height: number };
  dpr?: number;
  quality?: number;
  aspectRatio?: string;
  cropMode?: 'fill' | 'limit';
  gravity?: 'center' | 'north' | 'south' | 'east' | 'west';
} {
  const params: {
    width?: number;
    height?: number;
    fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside';
    rotation?: number;
    blur?: number;
    grayscale?: boolean;
    flip?: boolean;
    flop?: boolean;
    format?: 'jpeg' | 'jpg' | 'png' | 'webp' | 'avif';
    extract?: { x: number; y: number; width: number; height: number };
    dpr?: number;
    quality?: number;
    aspectRatio?: string;
    cropMode?: 'fill' | 'limit';
    gravity?: 'center' | 'north' | 'south' | 'east' | 'west';
  } = {};

  // transform 파라미터가 없으면 빈 객체 반환
  if (!query.transform) {
    return params;
  }

  // 콤마로 구분된 각 옵션 파싱
  const options = query.transform.split(',');

  for (const option of options) {
    const trimmedOption = option.trim();
    if (!trimmedOption) continue;

    // 콜론으로 키와 값 분리
    const colonIndex = trimmedOption.indexOf(':');

    if (colonIndex === -1) {
      // 값이 없는 Boolean 옵션 (grayscale, flip, flop)
      const key = trimmedOption;
      if (key === 'grayscale') params.grayscale = true;
      else if (key === 'flip') params.flip = true;
      else if (key === 'flop') params.flop = true;
    } else {
      // 키:값 형식
      const key = trimmedOption.substring(0, colonIndex);
      const value = trimmedOption.substring(colonIndex + 1);

      switch (key) {
        case 'w': {
          const width = parseInt(value, 10);
          if (!isNaN(width)) params.width = width;
          break;
        }

        case 'h': {
          const height = parseInt(value, 10);
          if (!isNaN(height)) params.height = height;
          break;
        }

        case 'fit':
          if (
            ['contain', 'cover', 'fill', 'inside', 'outside'].includes(value)
          ) {
            params.fit = value as
              | 'contain'
              | 'cover'
              | 'fill'
              | 'inside'
              | 'outside';
          }
          break;

        case 'rotation': {
          const rotation = parseInt(value, 10);
          if (!isNaN(rotation)) params.rotation = rotation;
          break;
        }

        case 'blur': {
          const blur = parseInt(value, 10);
          if (!isNaN(blur)) params.blur = blur;
          break;
        }

        case 'format':
          if (['jpeg', 'jpg', 'png', 'webp', 'avif'].includes(value)) {
            params.format = value as 'jpeg' | 'jpg' | 'png' | 'webp' | 'avif';
          }
          break;

        case 'extract': {
          // extract:x-y-width-height 형식
          const extractParts = value.split('-').map((v) => parseInt(v, 10));
          if (
            extractParts.length === 4 &&
            extractParts.every((v) => !isNaN(v))
          ) {
            params.extract = {
              x: extractParts[0],
              y: extractParts[1],
              width: extractParts[2],
              height: extractParts[3],
            };
          }
          break;
        }

        case 'dpr': {
          const dpr = parseFloat(value);
          if (!isNaN(dpr) && dpr >= 1.0 && dpr <= 4.0) {
            params.dpr = dpr;
          }
          break;
        }

        case 'quality': {
          const quality = parseInt(value, 10);
          if (!isNaN(quality) && quality >= 1 && quality <= 100) {
            params.quality = quality;
          }
          break;
        }

        case 'ar': {
          // ar:16-9 형식 검증
          const parts = value.split('-').map((v) => parseFloat(v));
          if (parts.length === 2 && parts.every((v) => !isNaN(v) && v > 0)) {
            params.aspectRatio = value;
          }
          break;
        }

        case 'c': {
          // c:fill 또는 c:limit
          if (['fill', 'limit'].includes(value)) {
            params.cropMode = value as 'fill' | 'limit';
          }
          break;
        }

        case 'g': {
          // g:center, g:north 등
          const validGravity = ['center', 'north', 'south', 'east', 'west'];
          if (validGravity.includes(value)) {
            params.gravity = value as
              | 'center'
              | 'north'
              | 'south'
              | 'east'
              | 'west';
          }
          break;
        }
      }
    }
  }

  return params;
}

describe('ImageController - parseTransformParams', () => {
  describe('기본 파싱 테스트', () => {
    it('transform 파라미터가 없으면 빈 객체를 반환해야 함', () => {
      const result = parseTransformParams({});
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parseTransformParams({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('크기 조정 옵션', () => {
    it('너비(w) 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'w:300' });
      expect(result.width).toBe(300);
    });

    it('높이(h) 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'h:200' });
      expect(result.height).toBe(200);
    });

    it('너비와 높이를 함께 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'w:300,h:200' });
      expect(result.width).toBe(300);
      expect(result.height).toBe(200);
    });

    it('fit 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'fit:cover' });
      expect(result.fit).toBe('cover');
    });

    it('유효하지 않은 fit 값은 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'fit:invalid' });
      expect(result.fit).toBeUndefined();
    });

    it('모든 fit 옵션을 지원해야 함', () => {
      const fitOptions = ['contain', 'cover', 'fill', 'inside', 'outside'];

      fitOptions.forEach((fitOption) => {
        const result = parseTransformParams({ transform: `fit:${fitOption}` });
        expect(result.fit).toBe(fitOption);
      });
    });
  });

  describe('회전 및 뒤집기 옵션', () => {
    it('rotation 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'rotation:90' });
      expect(result.rotation).toBe(90);
    });

    it('음수 rotation도 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'rotation:-90' });
      expect(result.rotation).toBe(-90);
    });

    it('flip Boolean 옵션을 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'flip' });
      expect(result.flip).toBe(true);
    });

    it('flop Boolean 옵션을 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'flop' });
      expect(result.flop).toBe(true);
    });

    it('flip과 flop을 함께 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'flip,flop' });
      expect(result.flip).toBe(true);
      expect(result.flop).toBe(true);
    });
  });

  describe('시각 효과 옵션', () => {
    it('blur 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'blur:5' });
      expect(result.blur).toBe(5);
    });

    it('grayscale Boolean 옵션을 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'grayscale' });
      expect(result.grayscale).toBe(true);
    });

    it('blur와 grayscale을 함께 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'blur:10,grayscale' });
      expect(result.blur).toBe(10);
      expect(result.grayscale).toBe(true);
    });
  });

  describe('포맷 옵션', () => {
    it('format 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'format:webp' });
      expect(result.format).toBe('webp');
    });

    it('모든 포맷 옵션을 지원해야 함', () => {
      const formats = ['jpeg', 'jpg', 'png', 'webp', 'avif'];

      formats.forEach((format) => {
        const result = parseTransformParams({ transform: `format:${format}` });
        expect(result.format).toBe(format);
      });
    });

    it('유효하지 않은 format 값은 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'format:gif' });
      expect(result.format).toBeUndefined();
    });
  });

  describe('영역 추출 옵션', () => {
    it('extract 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'extract:10-20-100-200',
      });
      expect(result.extract).toEqual({
        x: 10,
        y: 20,
        width: 100,
        height: 200,
      });
    });

    it('잘못된 extract 형식은 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'extract:10-20-100' });
      expect(result.extract).toBeUndefined();
    });

    it('숫자가 아닌 값이 포함된 extract는 무시해야 함', () => {
      const result = parseTransformParams({
        transform: 'extract:10-20-abc-200',
      });
      expect(result.extract).toBeUndefined();
    });
  });

  describe('DPR 옵션', () => {
    it('dpr 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'dpr:2.0' });
      expect(result.dpr).toBe(2.0);
    });

    it('소수점 dpr 값을 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'dpr:1.5' });
      expect(result.dpr).toBe(1.5);
    });

    it('1.0 미만의 dpr는 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'dpr:0.5' });
      expect(result.dpr).toBeUndefined();
    });

    it('4.0 초과의 dpr는 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'dpr:5.0' });
      expect(result.dpr).toBeUndefined();
    });

    it('정확히 1.0과 4.0은 허용해야 함', () => {
      const result1 = parseTransformParams({ transform: 'dpr:1.0' });
      expect(result1.dpr).toBe(1.0);

      const result2 = parseTransformParams({ transform: 'dpr:4.0' });
      expect(result2.dpr).toBe(4.0);
    });
  });

  describe('Quality 옵션', () => {
    it('quality 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:85' });
      expect(result.quality).toBe(85);
    });

    it('최소 quality 값(1)을 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:1' });
      expect(result.quality).toBe(1);
    });

    it('최대 quality 값(100)을 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:100' });
      expect(result.quality).toBe(100);
    });

    it('1 미만의 quality는 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:0' });
      expect(result.quality).toBeUndefined();
    });

    it('100 초과의 quality는 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:101' });
      expect(result.quality).toBeUndefined();
    });

    it('음수 quality는 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:-10' });
      expect(result.quality).toBeUndefined();
    });

    it('일반적인 quality 값들을 파싱해야 함', () => {
      const testCases = [50, 75, 85, 90, 95];

      testCases.forEach((qualityValue) => {
        const result = parseTransformParams({
          transform: `quality:${qualityValue}`,
        });
        expect(result.quality).toBe(qualityValue);
      });
    });
  });

  describe('복합 변환 옵션', () => {
    it('여러 옵션을 함께 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:300,h:200,fit:cover,format:webp',
      });

      expect(result.width).toBe(300);
      expect(result.height).toBe(200);
      expect(result.fit).toBe('cover');
      expect(result.format).toBe('webp');
    });

    it('숫자, Boolean, 문자열 옵션을 모두 포함한 복합 변환을 파싱해야 함', () => {
      const result = parseTransformParams({
        transform:
          'w:400,h:300,blur:5,grayscale,rotation:90,format:avif,dpr:2.0,quality:90',
      });

      expect(result.width).toBe(400);
      expect(result.height).toBe(300);
      expect(result.blur).toBe(5);
      expect(result.grayscale).toBe(true);
      expect(result.rotation).toBe(90);
      expect(result.format).toBe('avif');
      expect(result.dpr).toBe(2.0);
      expect(result.quality).toBe(90);
    });

    it('모든 옵션을 포함한 최대 복합 변환을 파싱해야 함', () => {
      const result = parseTransformParams({
        transform:
          'w:500,h:400,fit:contain,rotation:45,blur:3,grayscale,flip,flop,format:png,extract:10-20-100-200,dpr:1.5,quality:95',
      });

      expect(result.width).toBe(500);
      expect(result.height).toBe(400);
      expect(result.fit).toBe('contain');
      expect(result.rotation).toBe(45);
      expect(result.blur).toBe(3);
      expect(result.grayscale).toBe(true);
      expect(result.flip).toBe(true);
      expect(result.flop).toBe(true);
      expect(result.format).toBe('png');
      expect(result.extract).toEqual({ x: 10, y: 20, width: 100, height: 200 });
      expect(result.dpr).toBe(1.5);
      expect(result.quality).toBe(95);
    });
  });

  describe('공백 처리', () => {
    it('옵션 사이 공백을 올바르게 처리해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:300, h:200, fit:cover',
      });

      expect(result.width).toBe(300);
      expect(result.height).toBe(200);
      expect(result.fit).toBe('cover');
    });

    it('옵션 앞뒤 공백을 제거해야 함', () => {
      const result = parseTransformParams({
        transform: ' w:300 , h:200 , fit:cover ',
      });

      expect(result.width).toBe(300);
      expect(result.height).toBe(200);
      expect(result.fit).toBe('cover');
    });

    it('빈 옵션을 건너뛰어야 함', () => {
      const result = parseTransformParams({
        transform: 'w:300,,h:200',
      });

      expect(result.width).toBe(300);
      expect(result.height).toBe(200);
    });
  });

  describe('잘못된 입력 처리', () => {
    it('잘못된 숫자 형식은 무시해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:abc,h:200',
      });

      expect(result.width).toBeUndefined();
      expect(result.height).toBe(200);
    });

    it('알 수 없는 키는 무시해야 함', () => {
      const result = parseTransformParams({
        transform: 'unknown:value,w:300',
      });

      expect(result.width).toBe(300);
      expect(result).not.toHaveProperty('unknown');
    });

    it('콜론 없는 옵션 중 Boolean이 아닌 것은 무시해야 함', () => {
      const result = parseTransformParams({
        transform: 'invalid,grayscale,w:300',
      });

      expect(result.grayscale).toBe(true);
      expect(result.width).toBe(300);
      expect(result).not.toHaveProperty('invalid');
    });

    it('빈 값을 가진 옵션은 무시해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:,h:200',
      });

      expect(result.width).toBeUndefined();
      expect(result.height).toBe(200);
    });
  });

  describe('실제 사용 예시', () => {
    it('썸네일 변환을 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:200,h:200,fit:cover,format:webp,quality:85',
      });

      expect(result).toEqual({
        width: 200,
        height: 200,
        fit: 'cover',
        format: 'webp',
        quality: 85,
      });
    });

    it('블로그 이미지 변환을 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:800,format:auto,blur:1',
      });

      expect(result.width).toBe(800);
      expect(result.blur).toBe(1);
      // 'auto'는 유효한 format이 아니므로 무시됨
      expect(result.format).toBeUndefined();
    });

    it('모바일 최적화 변환을 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:375,dpr:1.5,format:webp,quality:90',
      });

      expect(result).toEqual({
        width: 375,
        dpr: 1.5,
        format: 'webp',
        quality: 90,
      });
    });

    it('고해상도 디스플레이 변환을 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:1920,dpr:2.0,format:avif,quality:80',
      });

      expect(result).toEqual({
        width: 1920,
        dpr: 2.0,
        format: 'avif',
        quality: 80,
      });
    });

    it('고품질 이미지 변환을 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:800,h:600,format:webp,quality:95',
      });

      expect(result).toEqual({
        width: 800,
        height: 600,
        format: 'webp',
        quality: 95,
      });
    });
  });

  describe('Quality 옵션', () => {
    it('quality 파라미터를 올바르게 파싱해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:85' });
      expect(result.quality).toBe(85);
    });

    it('유효한 quality 범위 (1-100)를 파싱해야 함', () => {
      const result1 = parseTransformParams({ transform: 'quality:1' });
      expect(result1.quality).toBe(1);

      const result100 = parseTransformParams({ transform: 'quality:100' });
      expect(result100.quality).toBe(100);

      const result50 = parseTransformParams({ transform: 'quality:50' });
      expect(result50.quality).toBe(50);
    });

    it('0 이하의 quality는 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:0' });
      expect(result.quality).toBeUndefined();
    });

    it('100 초과의 quality는 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:101' });
      expect(result.quality).toBeUndefined();
    });

    it('음수 quality는 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:-10' });
      expect(result.quality).toBeUndefined();
    });

    it('quality와 format을 함께 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'format:webp,quality:90',
      });
      expect(result.format).toBe('webp');
      expect(result.quality).toBe(90);
    });

    it('잘못된 quality 값은 무시해야 함', () => {
      const result = parseTransformParams({ transform: 'quality:abc' });
      expect(result.quality).toBeUndefined();
    });

    it('복합 변환에 quality 포함을 파싱해야 함', () => {
      const result = parseTransformParams({
        transform: 'w:400,h:300,fit:cover,format:avif,quality:80,dpr:2.0',
      });

      expect(result).toEqual({
        width: 400,
        height: 300,
        fit: 'cover',
        format: 'avif',
        quality: 80,
        dpr: 2.0,
      });
    });
  });

  describe('Transform 고급 파라미터 (ar, c, g)', () => {
    describe('ar (Aspect Ratio) 파라미터', () => {
      it('ar:16-9 형식을 파싱해야 함', () => {
        const result = parseTransformParams({ transform: 'ar:16-9' });
        expect(result.aspectRatio).toBe('16-9');
      });

      it('ar:1-1 정사각형 비율', () => {
        const result = parseTransformParams({ transform: 'ar:1-1' });
        expect(result.aspectRatio).toBe('1-1');
      });

      it('ar:4-3 표준 비율', () => {
        const result = parseTransformParams({ transform: 'ar:4-3' });
        expect(result.aspectRatio).toBe('4-3');
      });

      it('ar:21-9 와이드 비율', () => {
        const result = parseTransformParams({ transform: 'ar:21-9' });
        expect(result.aspectRatio).toBe('21-9');
      });

      it('소수점 비율 지원: ar:1.5-1', () => {
        const result = parseTransformParams({ transform: 'ar:1.5-1' });
        expect(result.aspectRatio).toBe('1.5-1');
      });

      it('잘못된 ar 형식은 무시: 하이픈 없음', () => {
        const result = parseTransformParams({ transform: 'ar:16' });
        expect(result.aspectRatio).toBeUndefined();
      });

      it('잘못된 ar 형식은 무시: 3개 값', () => {
        const result = parseTransformParams({ transform: 'ar:16-9-1' });
        expect(result.aspectRatio).toBeUndefined();
      });

      it('잘못된 ar 형식은 무시: 문자 포함', () => {
        const result = parseTransformParams({ transform: 'ar:abc-def' });
        expect(result.aspectRatio).toBeUndefined();
      });

      it('음수 비율은 무시', () => {
        const result = parseTransformParams({ transform: 'ar:-16-9' });
        expect(result.aspectRatio).toBeUndefined();
      });

      it('0 값은 무시', () => {
        const result = parseTransformParams({ transform: 'ar:0-9' });
        expect(result.aspectRatio).toBeUndefined();
      });
    });

    describe('c (Crop Mode) 파라미터', () => {
      it('c:fill을 파싱해야 함', () => {
        const result = parseTransformParams({ transform: 'c:fill' });
        expect(result.cropMode).toBe('fill');
      });

      it('c:limit을 파싱해야 함', () => {
        const result = parseTransformParams({ transform: 'c:limit' });
        expect(result.cropMode).toBe('limit');
      });

      it('유효하지 않은 c 값은 무시', () => {
        const result = parseTransformParams({ transform: 'c:invalid' });
        expect(result.cropMode).toBeUndefined();
      });

      it('c:contain은 무시 (fit 파라미터와 혼동 방지)', () => {
        const result = parseTransformParams({ transform: 'c:contain' });
        expect(result.cropMode).toBeUndefined();
      });
    });

    describe('g (Gravity) 파라미터', () => {
      it('g:center를 파싱해야 함', () => {
        const result = parseTransformParams({ transform: 'g:center' });
        expect(result.gravity).toBe('center');
      });

      it('모든 gravity 값 지원', () => {
        const positions = ['center', 'north', 'south', 'east', 'west'];
        positions.forEach((pos) => {
          const result = parseTransformParams({ transform: `g:${pos}` });
          expect(result.gravity).toBe(pos);
        });
      });

      it('유효하지 않은 g 값은 무시', () => {
        const result = parseTransformParams({ transform: 'g:invalid' });
        expect(result.gravity).toBeUndefined();
      });
    });

    describe('복합 파라미터', () => {
      it('ar, c, w 조합 파싱', () => {
        const result = parseTransformParams({
          transform: 'ar:16-9,c:fill,w:800',
        });
        expect(result).toMatchObject({
          aspectRatio: '16-9',
          cropMode: 'fill',
          width: 800,
        });
      });

      it('ar, c, g, w 전체 조합 파싱', () => {
        const result = parseTransformParams({
          transform: 'ar:16-9,c:fill,w:800,g:north',
        });
        expect(result).toMatchObject({
          aspectRatio: '16-9',
          cropMode: 'fill',
          width: 800,
          gravity: 'north',
        });
      });

      it('모든 파라미터 조합', () => {
        const result = parseTransformParams({
          transform:
            'w:800,ar:16-9,c:fill,g:center,format:webp,quality:90,dpr:2.0',
        });
        expect(result).toMatchObject({
          width: 800,
          aspectRatio: '16-9',
          cropMode: 'fill',
          gravity: 'center',
          format: 'webp',
          quality: 90,
          dpr: 2.0,
        });
      });

      it('c와 fit 모두 있을 때 둘 다 파싱 (우선순위는 나중에 처리)', () => {
        const result = parseTransformParams({
          transform: 'w:800,fit:contain,c:fill',
        });
        expect(result.fit).toBe('contain');
        expect(result.cropMode).toBe('fill');
        // 실제 우선순위 처리는 applyResize에서
      });

      it('ar과 h 모두 있을 때 둘 다 파싱 (우선순위는 나중에 처리)', () => {
        const result = parseTransformParams({
          transform: 'w:800,h:600,ar:16-9',
        });
        expect(result.width).toBe(800);
        expect(result.height).toBe(600);
        expect(result.aspectRatio).toBe('16-9');
        // 실제 우선순위 처리는 applyResize에서
      });
    });
  });
});

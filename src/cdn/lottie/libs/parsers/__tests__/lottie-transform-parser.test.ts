import { describe, it, expect } from 'vitest';
import { LottieTransformParser } from '../lottie-transform-parser';

describe('LottieTransformParser', () => {
  const parser = new LottieTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({
        url: 'https://example.com/animation.lottie',
      });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Boolean 파라미터 파싱', () => {
    it('loop을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'loop' });
      expect(result.loop).toBe(true);
    });

    it('autoplay를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'autoplay' });
      expect(result.autoplay).toBe(true);
    });

    it('loop과 autoplay를 함께 파싱해야 함', () => {
      const result = parser.parse({ transform: 'loop,autoplay' });
      expect(result.loop).toBe(true);
      expect(result.autoplay).toBe(true);
    });
  });

  describe('Speed 파라미터 파싱', () => {
    it('speed:1.0을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'speed:1.0' });
      expect(result.speed).toBe(1.0);
    });

    it('speed:0.5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'speed:0.5' });
      expect(result.speed).toBe(0.5);
    });

    it('speed:2.0을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'speed:2.0' });
      expect(result.speed).toBe(2.0);
    });

    it('speed:1.5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'speed:1.5' });
      expect(result.speed).toBe(1.5);
    });

    it('범위 밖 speed(0.4)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'speed:0.4' });
      expect(result.speed).toBeUndefined();
    });

    it('범위 밖 speed(2.1)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'speed:2.1' });
      expect(result.speed).toBeUndefined();
    });

    it('잘못된 speed(NaN)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'speed:abc' });
      expect(result.speed).toBeUndefined();
    });
  });

  describe('Width/Height 파라미터 파싱', () => {
    it('w:800을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'w:800' });
      expect(result.width).toBe(800);
    });

    it('width:1200을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'width:1200' });
      expect(result.width).toBe(1200);
    });

    it('h:600을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'h:600' });
      expect(result.height).toBe(600);
    });

    it('height:900을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'height:900' });
      expect(result.height).toBe(900);
    });

    it('w와 h를 함께 파싱해야 함', () => {
      const result = parser.parse({ transform: 'w:800,h:600' });
      expect(result.width).toBe(800);
      expect(result.height).toBe(600);
    });

    it('음수 width는 무시해야 함', () => {
      const result = parser.parse({ transform: 'w:-100' });
      expect(result.width).toBeUndefined();
    });

    it('음수 height는 무시해야 함', () => {
      const result = parser.parse({ transform: 'h:-100' });
      expect(result.height).toBeUndefined();
    });

    it('0 width는 무시해야 함', () => {
      const result = parser.parse({ transform: 'w:0' });
      expect(result.width).toBeUndefined();
    });
  });

  describe('Start/End 프레임 파라미터 파싱', () => {
    it('start:0을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'start:0' });
      expect(result.start).toBe(0);
    });

    it('start:10을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'start:10' });
      expect(result.start).toBe(10);
    });

    it('end:50을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'end:50' });
      expect(result.end).toBe(50);
    });

    it('end:100을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'end:100' });
      expect(result.end).toBe(100);
    });

    it('start와 end를 함께 파싱해야 함', () => {
      const result = parser.parse({ transform: 'start:10,end:50' });
      expect(result.start).toBe(10);
      expect(result.end).toBe(50);
    });

    it('음수 start는 무시해야 함', () => {
      const result = parser.parse({ transform: 'start:-10' });
      expect(result.start).toBeUndefined();
    });

    it('음수 end는 무시해야 함', () => {
      const result = parser.parse({ transform: 'end:-50' });
      expect(result.end).toBeUndefined();
    });

    it('잘못된 start(NaN)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'start:abc' });
      expect(result.start).toBeUndefined();
    });
  });

  describe('Background 파라미터 파싱', () => {
    it('background:FFFFFF를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'background:FFFFFF' });
      expect(result.background).toBe('FFFFFF');
    });

    it('background:FF0000을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'background:FF0000' });
      expect(result.background).toBe('FF0000');
    });

    it('background:00FF00을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'background:00FF00' });
      expect(result.background).toBe('00FF00');
    });

    it('소문자 16진수도 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'background:ff0000' });
      expect(result.background).toBe('ff0000');
    });

    it('3자리 16진수를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'background:FFF' });
      expect(result.background).toBe('FFF');
    });

    it('잘못된 16진수는 무시해야 함', () => {
      const result = parser.parse({ transform: 'background:GGGGGG' });
      expect(result.background).toBeUndefined();
    });

    it('빈 background는 무시해야 함', () => {
      const result = parser.parse({ transform: 'background:' });
      expect(result.background).toBeUndefined();
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'w:800,h:600,speed:1.5,loop',
      });
      expect(result).toEqual({
        width: 800,
        height: 600,
        speed: 1.5,
        loop: true,
      });
    });

    it('복잡한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'w:1200,h:800,speed:1.2,loop,autoplay,start:10,end:50,background:FF0000',
      });
      expect(result).toEqual({
        width: 1200,
        height: 800,
        speed: 1.2,
        loop: true,
        autoplay: true,
        start: 10,
        end: 50,
        background: 'FF0000',
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'w:800, h:600, speed:1.5',
      });
      expect(result).toEqual({
        width: 800,
        height: 600,
        speed: 1.5,
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'w:800,invalid:value,speed:1.5,speed:99,background:FF0000',
      });
      expect(result).toEqual({
        width: 800,
        speed: 1.5,
        background: 'FF0000',
      });
    });
  });

  describe('엣지 케이스', () => {
    it('알 수 없는 키는 무시해야 함', () => {
      const result = parser.parse({ transform: 'unknown:value' });
      expect(result).toEqual({});
    });

    it('빈 값은 무시해야 함', () => {
      const result = parser.parse({ transform: 'w:' });
      expect(result.width).toBeUndefined();
    });

    it('콜론만 있는 경우 무시해야 함', () => {
      const result = parser.parse({ transform: ':' });
      expect(result).toEqual({});
    });

    it('연속된 콤마는 무시해야 함', () => {
      const result = parser.parse({ transform: 'w:800,,h:600' });
      expect(result).toEqual({
        width: 800,
        height: 600,
      });
    });

    it('Boolean과 KeyValue 파라미터를 혼용해도 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'loop,w:800,autoplay,h:600' });
      expect(result).toEqual({
        loop: true,
        width: 800,
        autoplay: true,
        height: 600,
      });
    });
  });
});

import { describe, it, expect } from 'vitest';
import { AudioTransformParser } from '../audio-transform-parser';

describe('AudioTransformParser', () => {
  const parser = new AudioTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ url: 'https://example.com/audio.mp3' });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Format 파라미터 파싱', () => {
    it('format:mp3를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:mp3' });
      expect(result.format).toBe('mp3');
    });

    it('format:wav를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:wav' });
      expect(result.format).toBe('wav');
    });

    it('format:aac를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:aac' });
      expect(result.format).toBe('aac');
    });

    it('format:ogg를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:ogg' });
      expect(result.format).toBe('ogg');
    });

    it('format:flac를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:flac' });
      expect(result.format).toBe('flac');
    });

    it('format:m4a를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:m4a' });
      expect(result.format).toBe('m4a');
    });

    it('format:auto를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:auto' });
      expect(result.format).toBe('auto');
    });

    it('잘못된 format은 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:invalid' });
      expect(result.format).toBeUndefined();
    });
  });

  describe('Bitrate 파라미터 파싱', () => {
    it('bitrate:128k를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'bitrate:128k' });
      expect(result.bitrate).toBe('128k');
    });

    it('bitrate:192k를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'bitrate:192k' });
      expect(result.bitrate).toBe('192k');
    });

    it('bitrate:320k를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'bitrate:320k' });
      expect(result.bitrate).toBe('320k');
    });
  });

  describe('SampleRate 파라미터 파싱', () => {
    it('samplerate:44100을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'samplerate:44100' });
      expect(result.sampleRate).toBe(44100);
    });

    it('samplerate:48000을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'samplerate:48000' });
      expect(result.sampleRate).toBe(48000);
    });

    it('잘못된 samplerate(NaN)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'samplerate:abc' });
      expect(result.sampleRate).toBeUndefined();
    });
  });

  describe('Channels 파라미터 파싱 (범위 제한)', () => {
    it('channels:1 (모노)를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'channels:1' });
      expect(result.channels).toBe(1);
    });

    it('channels:2 (스테레오)를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'channels:2' });
      expect(result.channels).toBe(2);
    });

    it('범위 밖 channels:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'channels:0' });
      expect(result.channels).toBeUndefined();
    });

    it('범위 밖 channels:3은 무시해야 함', () => {
      const result = parser.parse({ transform: 'channels:3' });
      expect(result.channels).toBeUndefined();
    });
  });

  describe('Quality 파싱 (범위 제한)', () => {
    it('유효한 quality:80을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:80' });
      expect(result.quality).toBe(80);
    });

    it('최소값 quality:1을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:1' });
      expect(result.quality).toBe(1);
    });

    it('최대값 quality:100을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:100' });
      expect(result.quality).toBe(100);
    });

    it('범위 밖 quality:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:0' });
      expect(result.quality).toBeUndefined();
    });

    it('범위 밖 quality:101은 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:101' });
      expect(result.quality).toBeUndefined();
    });
  });

  describe('시간 제어 파라미터 파싱 (Phase 2)', () => {
    it('start를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'start:10' });
      expect(result.start).toBe(10);
    });

    it('start:0을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'start:0' });
      expect(result.start).toBe(0);
    });

    it('소수점 start:5.5를 파싱해야 함', () => {
      const result = parser.parse({ transform: 'start:5.5' });
      expect(result.start).toBe(5.5);
    });

    it('음수 start는 무시해야 함', () => {
      const result = parser.parse({ transform: 'start:-5' });
      expect(result.start).toBeUndefined();
    });

    it('end를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'end:30' });
      expect(result.end).toBe(30);
    });

    it('duration을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'duration:15' });
      expect(result.duration).toBe(15);
    });

    it('duration:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'duration:0' });
      expect(result.duration).toBeUndefined();
    });
  });

  describe('효과 파라미터 파싱 (Phase 2)', () => {
    it('normalize boolean을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'normalize' });
      expect(result.normalize).toBe(true);
    });

    it('fade를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fade:3' });
      expect(result.fade).toBe(3);
    });

    it('소수점 fade:2.5를 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fade:2.5' });
      expect(result.fade).toBe(2.5);
    });

    it('fade:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'fade:0' });
      expect(result.fade).toBeUndefined();
    });

    it('음수 fade는 무시해야 함', () => {
      const result = parser.parse({ transform: 'fade:-3' });
      expect(result.fade).toBeUndefined();
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:mp3,bitrate:192k,samplerate:48000',
      });
      expect(result).toEqual({
        format: 'mp3',
        bitrate: '192k',
        sampleRate: 48000,
      });
    });

    it('복잡한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'format:aac,bitrate:256k,samplerate:48000,channels:2,quality:90',
      });
      expect(result).toEqual({
        format: 'aac',
        bitrate: '256k',
        sampleRate: 48000,
        channels: 2,
        quality: 90,
      });
    });

    it('Phase 2 파라미터들을 포함한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'start:10,end:30,duration:20,normalize,fade:3,format:mp3,bitrate:192k',
      });
      expect(result).toEqual({
        start: 10,
        end: 30,
        duration: 20,
        normalize: true,
        fade: 3,
        format: 'mp3',
        bitrate: '192k',
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'format:mp3, bitrate:192k',
      });
      expect(result).toEqual({
        format: 'mp3',
        bitrate: '192k',
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:mp3,invalid:value,bitrate:192k,format:invalid',
      });
      expect(result).toEqual({
        format: 'mp3',
        bitrate: '192k',
      });
    });
  });

  describe('엣지 케이스', () => {
    it('알 수 없는 키는 무시해야 함', () => {
      const result = parser.parse({ transform: 'unknown:value' });
      expect(result).toEqual({});
    });

    it('빈 값은 빈 문자열로 파싱됨', () => {
      const result = parser.parse({ transform: 'bitrate:' });
      expect(result.bitrate).toBe('');
    });

    it('콜론만 있는 경우 무시해야 함', () => {
      const result = parser.parse({ transform: ':' });
      expect(result).toEqual({});
    });

    it('연속된 콤마는 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:mp3,,bitrate:192k' });
      expect(result).toEqual({
        format: 'mp3',
        bitrate: '192k',
      });
    });
  });
});

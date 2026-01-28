import { describe, it, expect } from 'vitest';
import {
  getVideoScaleArgs,
  getVideoCropArgs,
  getVideoFlipArgs,
  getVideoTransposeArgs,
  getVideoFPSArgs,
} from '../ffmpeg.util';

describe('ffmpeg.util - 비디오 기본 변환', () => {
  describe('getVideoScaleArgs', () => {
    it('너비와 높이를 모두 지정하면 정확한 크기로 스케일링해야 함', () => {
      const result = getVideoScaleArgs(1280, 720);
      expect(result).toEqual(['-vf', 'scale=1280:720']);
    });

    it('너비만 지정하면 높이는 비율 유지(-1)로 설정해야 함', () => {
      const result = getVideoScaleArgs(1280);
      expect(result).toEqual(['-vf', 'scale=1280:-1']);
    });

    it('높이만 지정하면 너비는 비율 유지(-1)로 설정해야 함', () => {
      const result = getVideoScaleArgs(undefined, 720);
      expect(result).toEqual(['-vf', 'scale=-1:720']);
    });

    it('아무것도 지정하지 않으면 빈 배열을 반환해야 함', () => {
      const result = getVideoScaleArgs();
      expect(result).toEqual([]);
    });
  });

  describe('getVideoCropArgs', () => {
    it('너비, 높이, x, y를 모두 지정하면 정확한 크롭 설정을 반환해야 함', () => {
      const result = getVideoCropArgs(800, 600, 100, 50);
      expect(result).toEqual(['-vf', 'crop=800:600:100:50']);
    });

    it('x, y를 생략하면 기본값 0으로 설정해야 함', () => {
      const result = getVideoCropArgs(800, 600);
      expect(result).toEqual(['-vf', 'crop=800:600:0:0']);
    });

    it('x만 지정하면 y는 0으로 설정해야 함', () => {
      const result = getVideoCropArgs(800, 600, 100);
      expect(result).toEqual(['-vf', 'crop=800:600:100:0']);
    });
  });

  describe('getVideoFlipArgs', () => {
    it('수평 반전(horizontal)을 요청하면 hflip 필터를 반환해야 함', () => {
      const result = getVideoFlipArgs('horizontal');
      expect(result).toEqual(['-vf', 'hflip']);
    });

    it('수직 반전(vertical)을 요청하면 vflip 필터를 반환해야 함', () => {
      const result = getVideoFlipArgs('vertical');
      expect(result).toEqual(['-vf', 'vflip']);
    });
  });

  describe('getVideoTransposeArgs', () => {
    it('90도 회전을 요청하면 transpose=1(시계방향)을 반환해야 함', () => {
      const result = getVideoTransposeArgs(90);
      expect(result).toEqual(['-vf', 'transpose=1']);
    });

    it('270도 회전을 요청하면 transpose=2(반시계방향)을 반환해야 함', () => {
      const result = getVideoTransposeArgs(270);
      expect(result).toEqual(['-vf', 'transpose=2']);
    });

    it('180도 회전을 요청하면 hflip,vflip 조합을 반환해야 함', () => {
      const result = getVideoTransposeArgs(180);
      expect(result).toEqual(['-vf', 'hflip,vflip']);
    });
  });

  describe('getVideoFPSArgs', () => {
    it('FPS를 지정하면 fps 필터를 반환해야 함', () => {
      const result = getVideoFPSArgs(30);
      expect(result).toEqual(['-vf', 'fps=30']);
    });

    it('소수점 FPS도 처리해야 함', () => {
      const result = getVideoFPSArgs(23.976);
      expect(result).toEqual(['-vf', 'fps=23.976']);
    });

    it('60 FPS도 처리해야 함', () => {
      const result = getVideoFPSArgs(60);
      expect(result).toEqual(['-vf', 'fps=60']);
    });
  });
});

import { describe, it, expect } from 'vitest';
import { VideoTransformParser } from '../video-transform-parser';

/**
 * VideoTransformParser 테스트 (Shallow Features)
 *
 * v2.0 변경사항:
 * - 3가지 파라미터만 테스트: format, thumbnail, preview
 * - 413줄 → 약 100줄로 축소
 */
describe('VideoTransformParser (Shallow Features)', () => {
  const parser = new VideoTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ url: 'https://example.com/video.mp4' });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Format 파라미터 (mp4, webm만 지원)', () => {
    it('format:mp4를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:mp4' });
      expect(result.format).toBe('mp4');
    });

    it('format:webm을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:webm' });
      expect(result.format).toBe('webm');
    });

    it('지원하지 않는 format:avi는 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:avi' });
      expect(result.format).toBeUndefined();
    });

    it('지원하지 않는 format:mov는 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:mov' });
      expect(result.format).toBeUndefined();
    });

    it('잘못된 format은 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:invalid' });
      expect(result.format).toBeUndefined();
    });
  });

  describe('Thumbnail 파라미터 (boolean 또는 초 단위 시간)', () => {
    it('thumbnail (boolean)을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'thumbnail' });
      expect(result.thumbnail).toBe(true);
    });

    it('thumbnail:true를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'thumbnail:true' });
      expect(result.thumbnail).toBe(true);
    });

    it('thumbnail:5.5 (숫자)를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'thumbnail:5.5' });
      expect(result.thumbnail).toBe(5.5);
    });

    it('thumbnail:0을 파싱해야 함 (첫 프레임)', () => {
      const result = parser.parse({ transform: 'thumbnail:0' });
      expect(result.thumbnail).toBe(0);
    });

    it('음수 thumbnail은 무시해야 함', () => {
      const result = parser.parse({ transform: 'thumbnail:-5' });
      expect(result.thumbnail).toBeUndefined();
    });
  });

  describe('Preview 파라미터 (boolean 또는 초 단위 길이)', () => {
    it('preview (boolean)를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'preview' });
      expect(result.preview).toBe(true);
    });

    it('preview:true를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'preview:true' });
      expect(result.preview).toBe(true);
    });

    it('preview:3 (기본값)을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'preview:3' });
      expect(result.preview).toBe(3);
    });

    it('preview:5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'preview:5' });
      expect(result.preview).toBe(5);
    });

    it('최소값 preview:1을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'preview:1' });
      expect(result.preview).toBe(1);
    });

    it('최대값 preview:10을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'preview:10' });
      expect(result.preview).toBe(10);
    });

    it('범위 밖 preview:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'preview:0' });
      expect(result.preview).toBeUndefined();
    });

    it('범위 밖 preview:11은 무시해야 함', () => {
      const result = parser.parse({ transform: 'preview:11' });
      expect(result.preview).toBeUndefined();
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('format과 thumbnail을 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:mp4,thumbnail:5',
      });
      expect(result).toEqual({
        format: 'mp4',
        thumbnail: 5,
      });
    });

    it('format과 preview를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:webm,preview:3',
      });
      expect(result).toEqual({
        format: 'webm',
        preview: 3,
      });
    });

    it('모든 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:mp4,thumbnail:true,preview:5',
      });
      expect(result).toEqual({
        format: 'mp4',
        thumbnail: true,
        preview: 5,
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'format:mp4, thumbnail:true, preview:3',
      });
      expect(result).toEqual({
        format: 'mp4',
        thumbnail: true,
        preview: 3,
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:mp4,invalid:value,resolution:1080p,preview:3',
      });
      expect(result).toEqual({
        format: 'mp4',
        preview: 3,
      });
    });
  });

  describe('엣지 케이스', () => {
    it('알 수 없는 키는 무시해야 함', () => {
      const result = parser.parse({ transform: 'unknown:value' });
      expect(result).toEqual({});
    });

    it('제거된 파라미터(resolution, quality 등)는 무시해야 함', () => {
      const result = parser.parse({
        transform:
          'resolution:1080p,quality:80,codec:h264,bitrate:2M,width:1920,height:1080',
      });
      // width와 height는 Phase 1에서 추가된 유효한 파라미터
      // resolution, quality, codec, bitrate는 제거된 파라미터이므로 무시됨
      expect(result).toEqual({
        width: 1920,
        height: 1080,
      });
    });

    it('빈 값은 무시되어야 함', () => {
      const result = parser.parse({ transform: 'format:' });
      // 빈 문자열은 allowedFormats에 없으므로 무시됨
      expect(result.format).toBeUndefined();
    });

    it('콜론만 있는 경우 무시해야 함', () => {
      const result = parser.parse({ transform: ':' });
      expect(result).toEqual({});
    });

    it('연속된 콤마는 무시해야 함', () => {
      const result = parser.parse({
        transform: 'format:mp4,,preview:3',
      });
      expect(result).toEqual({
        format: 'mp4',
        preview: 3,
      });
    });
  });

  describe('GIF 변환 파라미터', () => {
    it('format:gif를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:gif' });
      expect(result.format).toBe('gif');
    });

    it('start 파라미터를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'start:5' });
      expect(result.start).toBe(5);
    });

    it('end 파라미터를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'end:10' });
      expect(result.end).toBe(10);
    });

    it('start:0을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'start:0' });
      expect(result.start).toBe(0);
    });

    it('음수 start는 무시해야 함', () => {
      const result = parser.parse({ transform: 'start:-5' });
      expect(result.start).toBeUndefined();
    });

    it('음수 end는 무시해야 함', () => {
      const result = parser.parse({ transform: 'end:-10' });
      expect(result.end).toBeUndefined();
    });

    it('fps 파라미터를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fps:15' });
      expect(result.fps).toBe(15);
    });

    it('최소 fps:1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fps:1' });
      expect(result.fps).toBe(1);
    });

    it('최대 fps:30을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fps:30' });
      expect(result.fps).toBe(30);
    });

    it('범위 밖 fps:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'fps:0' });
      expect(result.fps).toBeUndefined();
    });

    it('범위 밖 fps:31은 무시해야 함', () => {
      const result = parser.parse({ transform: 'fps:31' });
      expect(result.fps).toBeUndefined();
    });

    it('gifQuality:low를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'gifQuality:low' });
      expect(result.gifQuality).toBe('low');
    });

    it('gifQuality:medium을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'gifQuality:medium' });
      expect(result.gifQuality).toBe('medium');
    });

    it('gifQuality:high를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'gifQuality:high' });
      expect(result.gifQuality).toBe('high');
    });

    it('잘못된 gifQuality는 무시해야 함', () => {
      const result = parser.parse({ transform: 'gifQuality:invalid' });
      expect(result.gifQuality).toBeUndefined();
    });

    it('GIF 변환을 위한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:gif,start:5,end:10,fps:15,gifQuality:high',
      });
      expect(result).toEqual({
        format: 'gif',
        start: 5,
        end: 10,
        fps: 15,
        gifQuality: 'high',
      });
    });

    it('start와 end 파라미터만으로 GIF를 생성할 수 있어야 함', () => {
      const result = parser.parse({
        transform: 'format:gif,start:2,end:7',
      });
      expect(result).toEqual({
        format: 'gif',
        start: 2,
        end: 7,
      });
    });

    it('기본 설정으로 GIF를 생성할 수 있어야 함 (format만 지정)', () => {
      const result = parser.parse({
        transform: 'format:gif',
      });
      expect(result).toEqual({
        format: 'gif',
      });
    });
  });

  describe('기본 변환 파라미터 (Phase 1)', () => {
    describe('width/height 파라미터', () => {
      it('width를 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'width:1280' });
        expect(result.width).toBe(1280);
      });

      it('height를 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'height:720' });
        expect(result.height).toBe(720);
      });

      it('width와 height를 동시에 파싱해야 함', () => {
        const result = parser.parse({ transform: 'width:1920,height:1080' });
        expect(result.width).toBe(1920);
        expect(result.height).toBe(1080);
      });

      it('음수 width는 무시해야 함', () => {
        const result = parser.parse({ transform: 'width:-100' });
        expect(result.width).toBeUndefined();
      });

      it('음수 height는 무시해야 함', () => {
        const result = parser.parse({ transform: 'height:-100' });
        expect(result.height).toBeUndefined();
      });

      it('0은 무시해야 함', () => {
        const result = parser.parse({ transform: 'width:0,height:0' });
        expect(result.width).toBeUndefined();
        expect(result.height).toBeUndefined();
      });
    });

    describe('crop 파라미터', () => {
      it('crop을 w:h:x:y 형식으로 파싱해야 함', () => {
        const result = parser.parse({ transform: 'crop:800:600:100:50' });
        expect(result.crop).toEqual({ w: 800, h: 600, x: 100, y: 50 });
      });

      it('crop을 w:h 형식으로 파싱해야 함 (x, y는 0)', () => {
        const result = parser.parse({ transform: 'crop:800:600' });
        expect(result.crop).toEqual({ w: 800, h: 600, x: 0, y: 0 });
      });

      it('crop을 w:h:x 형식으로 파싱해야 함 (y는 0)', () => {
        const result = parser.parse({ transform: 'crop:800:600:100' });
        expect(result.crop).toEqual({ w: 800, h: 600, x: 100, y: 0 });
      });

      it('잘못된 crop 형식은 무시해야 함 (값이 1개)', () => {
        const result = parser.parse({ transform: 'crop:800' });
        expect(result.crop).toBeUndefined();
      });

      it('음수 값이 있는 crop은 무시해야 함', () => {
        const result = parser.parse({ transform: 'crop:-800:600' });
        expect(result.crop).toBeUndefined();
      });

      it('0 크기의 crop은 무시해야 함', () => {
        const result = parser.parse({ transform: 'crop:0:600' });
        expect(result.crop).toBeUndefined();
      });
    });

    describe('flip 파라미터', () => {
      it('flip:h를 horizontal로 파싱해야 함', () => {
        const result = parser.parse({ transform: 'flip:h' });
        expect(result.flip).toBe('horizontal');
      });

      it('flip:v를 vertical로 파싱해야 함', () => {
        const result = parser.parse({ transform: 'flip:v' });
        expect(result.flip).toBe('vertical');
      });

      it('flip:horizontal을 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'flip:horizontal' });
        expect(result.flip).toBe('horizontal');
      });

      it('flip:vertical을 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'flip:vertical' });
        expect(result.flip).toBe('vertical');
      });

      it('잘못된 flip 값은 무시해야 함', () => {
        const result = parser.parse({ transform: 'flip:invalid' });
        expect(result.flip).toBeUndefined();
      });
    });

    describe('rotate 파라미터', () => {
      it('rotate:90을 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'rotate:90' });
        expect(result.rotate).toBe(90);
      });

      it('rotate:180을 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'rotate:180' });
        expect(result.rotate).toBe(180);
      });

      it('rotate:270을 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'rotate:270' });
        expect(result.rotate).toBe(270);
      });

      it('잘못된 rotate 값은 무시해야 함 (45도)', () => {
        const result = parser.parse({ transform: 'rotate:45' });
        expect(result.rotate).toBeUndefined();
      });

      it('잘못된 rotate 값은 무시해야 함 (360도)', () => {
        const result = parser.parse({ transform: 'rotate:360' });
        expect(result.rotate).toBeUndefined();
      });
    });

    describe('복합 변환 파라미터', () => {
      it('리사이징과 크롭을 동시에 파싱해야 함', () => {
        const result = parser.parse({
          transform: 'width:1920,height:1080,crop:800:600:100:50',
        });
        expect(result).toEqual({
          width: 1920,
          height: 1080,
          crop: { w: 800, h: 600, x: 100, y: 50 },
        });
      });

      it('모든 기본 변환 파라미터를 동시에 파싱해야 함', () => {
        const result = parser.parse({
          transform: 'width:1280,height:720,flip:h,rotate:90',
        });
        expect(result).toEqual({
          width: 1280,
          height: 720,
          flip: 'horizontal',
          rotate: 90,
        });
      });

      it('기존 파라미터와 새 파라미터를 동시에 파싱해야 함', () => {
        const result = parser.parse({
          transform: 'format:mp4,width:1280,height:720,thumbnail:5',
        });
        expect(result).toEqual({
          format: 'mp4',
          width: 1280,
          height: 720,
          thumbnail: 5,
        });
      });
    });
  });
});

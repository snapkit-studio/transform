import { describe, expect, it } from 'vitest';
import { TransformParser } from '../transform-parser';

describe('TransformParser', () => {
  const parser = new TransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ url: 'https://example.com/image.jpg' });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('숫자 파라미터 파싱', () => {
    it('width를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'w:800' });
      expect(result.width).toBe(800);
    });

    it('height를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'h:600' });
      expect(result.height).toBe(600);
    });

    it('rotation을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'rotation:90' });
      expect(result.rotation).toBe(90);
    });

    it('blur를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'blur:5' });
      expect(result.blur).toBe(5);
    });

    it('quality를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:85' });
      expect(result.quality).toBe(85);
    });

    it('잘못된 숫자 값(NaN)은 무시해야 함', () => {
      const result = parser.parse({ transform: 'w:abc' });
      expect(result.width).toBeUndefined();
    });
  });

  describe('Boolean 파라미터 파싱', () => {
    it('grayscale을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'grayscale' });
      expect(result.grayscale).toBe(true);
    });

    it('flip을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'flip' });
      expect(result.flip).toBe(true);
    });

    it('flop을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'flop' });
      expect(result.flop).toBe(true);
    });

    it('여러 Boolean 옵션을 동시에 파싱해야 함', () => {
      const result = parser.parse({ transform: 'grayscale,flip,flop' });
      expect(result.grayscale).toBe(true);
      expect(result.flip).toBe(true);
      expect(result.flop).toBe(true);
    });
  });

  describe('Format 파라미터 파싱', () => {
    it('format:jpeg를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:jpeg' });
      expect(result.format).toBe('jpeg');
    });

    it('format:jpg를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:jpg' });
      expect(result.format).toBe('jpg');
    });

    it('format:png를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:png' });
      expect(result.format).toBe('png');
    });

    it('format:webp를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:webp' });
      expect(result.format).toBe('webp');
    });

    it('format:avif를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:avif' });
      expect(result.format).toBe('avif');
    });

    it('format:auto를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:auto' });
      expect(result.format).toBe('auto');
    });

    it('잘못된 format은 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:invalid' });
      expect(result.format).toBeUndefined();
    });

    it('format:mp4를 올바르게 파싱해야 함 (GIF → Video)', () => {
      const result = parser.parse({ transform: 'format:mp4' });
      expect(result.format).toBe('mp4');
    });

    it('format:webm을 올바르게 파싱해야 함 (GIF → Video)', () => {
      const result = parser.parse({ transform: 'format:webm' });
      expect(result.format).toBe('webm');
    });

    it('비디오 포맷과 크기 파라미터를 함께 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'w:800,h:600,format:mp4,quality:85',
      });
      expect(result.width).toBe(800);
      expect(result.height).toBe(600);
      expect(result.format).toBe('mp4');
      expect(result.quality).toBe(85);
    });
  });

  describe('Fit 모드 파싱', () => {
    it('fit:contain을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fit:contain' });
      expect(result.fit).toBe('contain');
    });

    it('fit:cover를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fit:cover' });
      expect(result.fit).toBe('cover');
    });

    it('fit:fill을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fit:fill' });
      expect(result.fit).toBe('fill');
    });

    it('fit:inside를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fit:inside' });
      expect(result.fit).toBe('inside');
    });

    it('fit:outside를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'fit:outside' });
      expect(result.fit).toBe('outside');
    });

    it('잘못된 fit 값은 무시해야 함', () => {
      const result = parser.parse({ transform: 'fit:invalid' });
      expect(result.fit).toBeUndefined();
    });
  });

  describe('DPR 파싱 (범위 제한)', () => {
    it('유효한 dpr:2.0을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpr:2.0' });
      expect(result.dpr).toBe(2.0);
    });

    it('유효한 dpr:1.5를 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpr:1.5' });
      expect(result.dpr).toBe(1.5);
    });

    it('최소값 dpr:1.0을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpr:1.0' });
      expect(result.dpr).toBe(1.0);
    });

    it('최대값 dpr:4.0을 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dpr:4.0' });
      expect(result.dpr).toBe(4.0);
    });

    it('범위 밖 dpr:0.5는 무시해야 함', () => {
      const result = parser.parse({ transform: 'dpr:0.5' });
      expect(result.dpr).toBeUndefined();
    });

    it('범위 밖 dpr:5.0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'dpr:5.0' });
      expect(result.dpr).toBeUndefined();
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

  describe('Extract 파라미터 파싱', () => {
    it('extract:10-20-100-200을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'extract:10-20-100-200' });
      expect(result.extract).toEqual({
        x: 10,
        y: 20,
        width: 100,
        height: 200,
      });
    });

    it('잘못된 extract (3개 값)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'extract:10-20-100' });
      expect(result.extract).toBeUndefined();
    });

    it('잘못된 extract (5개 값)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'extract:10-20-100-200-300' });
      expect(result.extract).toBeUndefined();
    });

    it('NaN이 포함된 extract는 무시해야 함', () => {
      const result = parser.parse({ transform: 'extract:10-20-abc-200' });
      expect(result.extract).toBeUndefined();
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'w:800,h:600,format:webp,quality:85',
      });
      expect(result).toEqual({
        width: 800,
        height: 600,
        format: 'webp',
        quality: 85,
      });
    });

    it('복잡한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'w:1200,h:800,fit:fill,format:avif,dpr:2.0,quality:90,grayscale',
      });
      expect(result).toEqual({
        width: 1200,
        height: 800,
        fit: 'fill',
        format: 'avif',
        dpr: 2.0,
        quality: 90,
        grayscale: true,
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'w:800, h:600, format:webp',
      });
      expect(result).toEqual({
        width: 800,
        height: 600,
        format: 'webp',
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'w:800,invalid:value,h:600,format:invalid,quality:85',
      });
      expect(result).toEqual({
        width: 800,
        height: 600,
        quality: 85,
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
  });

  describe('에러 메시지 개선 (Strict Mode 지원)', () => {
    it('기본 동작: 잘못된 값은 무시되고 에러가 발생하지 않아야 함', () => {
      // strict mode가 false(기본값)일 때는 silent failure
      const result = parser.parse({
        transform: 'w:invalid,h:600,quality:abc',
      });

      // 잘못된 값은 무시되고, 유효한 값만 파싱됨
      expect(result.width).toBeUndefined();
      expect(result.height).toBe(600);
      expect(result.quality).toBeUndefined();
    });

    it('잘못된 format 값은 무시되어야 함', () => {
      const result = parser.parse({
        transform: 'format:bmp,w:800',
      });

      // bmp는 지원하지 않는 포맷이므로 무시됨
      expect(result.format).toBeUndefined();
      expect(result.width).toBe(800);
    });

    it('범위를 벗어난 값도 파싱됨 (검증은 서비스 레이어에서)', () => {
      const result = parser.parse({
        transform: 'w:5000,h:600',
      });

      // 파서는 범위 검증을 하지 않고, 서비스 레이어에서 처리
      expect(result.width).toBe(5000);
      expect(result.height).toBe(600);
    });

    it('음수 값도 파싱됨 (검증은 서비스 레이어에서)', () => {
      const result = parser.parse({
        transform: 'w:-800,h:600',
      });

      expect(result.width).toBe(-800);
      expect(result.height).toBe(600);
    });

    it('quality 범위 검증: 1-100 범위 밖의 값은 무시되어야 함', () => {
      const result1 = parser.parse({ transform: 'quality:0' });
      const result2 = parser.parse({ transform: 'quality:101' });
      const result3 = parser.parse({ transform: 'quality:50' });

      expect(result1.quality).toBeUndefined();
      expect(result2.quality).toBeUndefined();
      expect(result3.quality).toBe(50);
    });

    it('dpr 범위 검증: 1.0-4.0 범위 밖의 값은 무시되어야 함', () => {
      const result1 = parser.parse({ transform: 'dpr:0.5' });
      const result2 = parser.parse({ transform: 'dpr:5.0' });
      const result3 = parser.parse({ transform: 'dpr:2.0' });

      expect(result1.dpr).toBeUndefined();
      expect(result2.dpr).toBeUndefined();
      expect(result3.dpr).toBe(2.0);
    });

    it('blur 값 파싱 (범위 검증은 서비스 레이어에서)', () => {
      const result1 = parser.parse({ transform: 'blur:0' });
      const result2 = parser.parse({ transform: 'blur:1001' });
      const result3 = parser.parse({ transform: 'blur:5' });

      expect(result1.blur).toBe(0);
      expect(result2.blur).toBe(1001);
      expect(result3.blur).toBe(5);
    });

    it('rotation 값 파싱 (범위 검증은 서비스 레이어에서)', () => {
      const result1 = parser.parse({ transform: 'rotation:-1' });
      const result2 = parser.parse({ transform: 'rotation:361' });
      const result3 = parser.parse({ transform: 'rotation:90' });

      expect(result1.rotation).toBe(-1);
      expect(result2.rotation).toBe(361);
      expect(result3.rotation).toBe(90);
    });

    it('복합 시나리오: 일부는 유효하고 일부는 무효한 경우', () => {
      const result = parser.parse({
        transform:
          'w:800,h:invalid,format:webp,quality:150,dpr:2.5,rotation:45',
      });

      // 유효한 값들
      expect(result.width).toBe(800);
      expect(result.format).toBe('webp');
      expect(result.dpr).toBe(2.5);
      expect(result.rotation).toBe(45);

      // 무효한 값들 (무시됨)
      expect(result.height).toBeUndefined(); // invalid는 숫자가 아님
      expect(result.quality).toBeUndefined(); // 150은 범위 초과
    });
  });

  describe('Content-Disposition 파라미터 파싱 (dl)', () => {
    it('dl 파라미터가 없으면 disposition이 undefined여야 함', () => {
      const result = parser.parse({ transform: 'w:800,h:600' });
      expect(result.disposition).toBeUndefined();
    });

    it('dl:1을 파싱하면 disposition="1"이 설정되어야 함', () => {
      const result = parser.parse({ transform: 'w:800,dl:1' });
      expect(result.width).toBe(800);
      expect(result.disposition).toBe('1');
    });

    it('dl:filename을 파싱하면 disposition="filename"이 설정되어야 함', () => {
      const result = parser.parse({ transform: 'w:800,dl:my-photo' });
      expect(result.disposition).toBe('my-photo');
    });

    it('dl:한글파일명을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'dl:내사진' });
      expect(result.disposition).toBe('내사진');
    });

    it('다른 파라미터와 함께 사용할 수 있어야 함', () => {
      const result = parser.parse({
        transform: 'w:800,h:600,format:webp,dl:optimized-image',
      });
      expect(result.width).toBe(800);
      expect(result.height).toBe(600);
      expect(result.format).toBe('webp');
      expect(result.disposition).toBe('optimized-image');
    });

    describe('보안 검증 (sanitization)', () => {
      it('Path Traversal 공격을 방어해야 함 (../ 제거)', () => {
        const result = parser.parse({ transform: 'dl:../../../etc/passwd' });
        expect(result.disposition).toBe('etcpasswd');
      });

      it('슬래시를 제거해야 함 (/ 제거)', () => {
        const result = parser.parse({ transform: 'dl:path/to/file' });
        expect(result.disposition).toBe('pathtofile');
      });

      it('백슬래시를 제거해야 함 (\\ 제거)', () => {
        const result = parser.parse({ transform: 'dl:path\\to\\file' });
        expect(result.disposition).toBe('pathtofile');
      });

      it('XSS 공격을 방어해야 함 (< > 제거)', () => {
        const result = parser.parse({
          transform: 'dl:<script>alert(1)</script>',
        });
        expect(result.disposition).toBe('scriptalert(1)script');
      });

      it('위험한 특수문자를 제거해야 함 (" : | ? * 등)', () => {
        const result = parser.parse({
          transform: 'dl:file"name:with|special?chars*',
        });
        expect(result.disposition).toBe('filenamewithspecialchars');
      });

      it('제어 문자를 제거해야 함', () => {
        const result = parser.parse({ transform: 'dl:file\x00\x1Fname' });
        expect(result.disposition).toBe('filename');
      });

      it('앞뒤 공백을 제거해야 함', () => {
        const result = parser.parse({ transform: 'dl:  my-photo  ' });
        expect(result.disposition).toBe('my-photo');
      });

      it('최대 길이 255자로 제한해야 함', () => {
        const longName = 'a'.repeat(300);
        const result = parser.parse({ transform: `dl:${longName}` });
        expect(result.disposition).toBe('a'.repeat(255));
      });

      it('빈 문자열인 경우 기본값 "1"을 반환해야 함', () => {
        const result = parser.parse({ transform: 'dl:' });
        expect(result.disposition).toBe('1');
      });

      it('모든 문자가 제거되면 기본값 "1"을 반환해야 함', () => {
        const result = parser.parse({ transform: 'dl:<>:"|?*' });
        expect(result.disposition).toBe('1');
      });
    });

    it('preset과 함께 사용할 수 있어야 함', () => {
      const result = parser.parse({
        transform: 'preset:facebook_og,dl:social-image',
      });
      expect(result.width).toBe(1200);
      expect(result.height).toBe(630);
      expect(result.fit).toBe('cover');
      expect(result.disposition).toBe('social-image');
    });
  });

  describe('SNS Preset 파라미터 파싱', () => {
    it('preset:facebook_og를 올바르게 파싱하여 1200x630 크기와 cover fit으로 변환해야 함', () => {
      const result = parser.parse({ transform: 'preset:facebook_og' });
      expect(result.width).toBe(1200);
      expect(result.height).toBe(630);
      expect(result.fit).toBe('cover');
    });

    it('preset:instagram_post를 올바르게 파싱하여 1080x1080 크기와 cover fit으로 변환해야 함', () => {
      const result = parser.parse({ transform: 'preset:instagram_post' });
      expect(result.width).toBe(1080);
      expect(result.height).toBe(1080);
      expect(result.fit).toBe('cover');
    });

    it('preset:instagram_story를 올바르게 파싱하여 1080x1920 크기와 cover fit으로 변환해야 함', () => {
      const result = parser.parse({ transform: 'preset:instagram_story' });
      expect(result.width).toBe(1080);
      expect(result.height).toBe(1920);
      expect(result.fit).toBe('cover');
    });

    it('preset:twitter_card를 올바르게 파싱하여 1200x628 크기와 cover fit으로 변환해야 함', () => {
      const result = parser.parse({ transform: 'preset:twitter_card' });
      expect(result.width).toBe(1200);
      expect(result.height).toBe(628);
      expect(result.fit).toBe('cover');
    });

    it('preset:linkedin_post를 올바르게 파싱하여 1200x627 크기와 cover fit으로 변환해야 함', () => {
      const result = parser.parse({ transform: 'preset:linkedin_post' });
      expect(result.width).toBe(1200);
      expect(result.height).toBe(627);
      expect(result.fit).toBe('cover');
    });

    it('잘못된 preset 이름은 무시해야 함', () => {
      const result = parser.parse({ transform: 'preset:invalid_preset' });
      expect(result.width).toBeUndefined();
      expect(result.height).toBeUndefined();
      expect(result.fit).toBeUndefined();
    });

    it('preset과 다른 파라미터를 함께 사용할 경우 명시적 파라미터가 우선순위를 가져야 함', () => {
      const result = parser.parse({
        transform: 'preset:facebook_og,w:800,quality:90',
      });
      expect(result.width).toBe(800); // preset의 1200이 아닌 명시적 800
      expect(result.height).toBe(630); // preset에서
      expect(result.fit).toBe('cover'); // preset에서
      expect(result.quality).toBe(90);
    });

    it('preset과 format을 함께 사용할 수 있어야 함', () => {
      const result = parser.parse({
        transform: 'preset:instagram_post,format:webp',
      });
      expect(result.width).toBe(1080);
      expect(result.height).toBe(1080);
      expect(result.fit).toBe('cover');
      expect(result.format).toBe('webp');
    });

    it('빈 preset 값은 무시해야 함', () => {
      const result = parser.parse({ transform: 'preset:' });
      expect(result.width).toBeUndefined();
      expect(result.height).toBeUndefined();
    });
  });

  describe('애니메이션 파라미터 파싱 (loop, delay, colors, dither)', () => {
    describe('loop 파라미터', () => {
      it('loop:3을 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,loop:3' });
        expect(result.loop).toBe(3);
      });

      it('loop:0을 올바르게 파싱해야 함 (무한 반복)', () => {
        const result = parser.parse({ transform: 'format:gif,loop:0' });
        expect(result.loop).toBe(0);
      });

      it('loop:100 최대값을 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,loop:100' });
        expect(result.loop).toBe(100);
      });

      it('범위 밖 loop:101은 무시해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,loop:101' });
        expect(result.loop).toBeUndefined();
      });

      it('음수 loop:-1은 무시해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,loop:-1' });
        expect(result.loop).toBeUndefined();
      });
    });

    describe('delay 파라미터', () => {
      it('delay:200을 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,delay:200' });
        expect(result.delay).toBe(200);
      });

      it('delay:10 최소값을 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,delay:10' });
        expect(result.delay).toBe(10);
      });

      it('delay:10000 최대값을 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,delay:10000' });
        expect(result.delay).toBe(10000);
      });

      it('범위 밖 delay:9는 무시해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,delay:9' });
        expect(result.delay).toBeUndefined();
      });

      it('범위 밖 delay:10001은 무시해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,delay:10001' });
        expect(result.delay).toBeUndefined();
      });
    });

    describe('colors 파라미터 (GIF 전용)', () => {
      it('colors:128을 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,colors:128' });
        expect(result.colors).toBe(128);
      });

      it('colors:2 최소값을 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,colors:2' });
        expect(result.colors).toBe(2);
      });

      it('colors:256 최대값을 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,colors:256' });
        expect(result.colors).toBe(256);
      });

      it('범위 밖 colors:1은 무시해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,colors:1' });
        expect(result.colors).toBeUndefined();
      });

      it('범위 밖 colors:257은 무시해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,colors:257' });
        expect(result.colors).toBeUndefined();
      });
    });

    describe('dither 파라미터 (GIF 전용)', () => {
      it('dither:0.5를 올바르게 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,dither:0.5' });
        expect(result.dither).toBe(0.5);
      });

      it('dither:0 최소값을 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,dither:0' });
        expect(result.dither).toBe(0);
      });

      it('dither:1 최대값을 파싱해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,dither:1' });
        expect(result.dither).toBe(1);
      });

      it('범위 밖 dither:1.1은 무시해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,dither:1.1' });
        expect(result.dither).toBeUndefined();
      });

      it('범위 밖 dither:-0.1은 무시해야 함', () => {
        const result = parser.parse({ transform: 'format:gif,dither:-0.1' });
        expect(result.dither).toBeUndefined();
      });
    });

    describe('복합 애니메이션 파라미터', () => {
      it('GIF에서 여러 애니메이션 파라미터를 함께 파싱해야 함', () => {
        const result = parser.parse({
          transform: 'format:gif,loop:3,delay:200,colors:64,dither:0.5',
        });
        expect(result.format).toBe('gif');
        expect(result.loop).toBe(3);
        expect(result.delay).toBe(200);
        expect(result.colors).toBe(64);
        expect(result.dither).toBe(0.5);
      });

      it('webp에서 loop과 delay를 파싱해야 함 (GIF 소스용)', () => {
        const result = parser.parse({
          transform: 'format:webp,loop:5,delay:100',
        });
        expect(result.format).toBe('webp');
        expect(result.loop).toBe(5);
        expect(result.delay).toBe(100);
      });
    });
  });
});

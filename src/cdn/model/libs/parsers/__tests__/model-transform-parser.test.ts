import { describe, it, expect } from 'vitest';
import { ModelTransformParser } from '../model-transform-parser';

describe('ModelTransformParser', () => {
  const parser = new ModelTransformParser();

  describe('기본 기능', () => {
    it('빈 쿼리는 빈 객체를 반환해야 함', () => {
      const result = parser.parse({});
      expect(result).toEqual({});
    });

    it('transform이 없으면 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ url: 'https://example.com/model.glb' });
      expect(result).toEqual({});
    });

    it('빈 transform 문자열은 빈 객체를 반환해야 함', () => {
      const result = parser.parse({ transform: '' });
      expect(result).toEqual({});
    });
  });

  describe('Format 파라미터 파싱', () => {
    it('format:gltf를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:gltf' });
      expect(result.format).toBe('gltf');
    });

    it('format:glb를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:glb' });
      expect(result.format).toBe('glb');
    });

    it('format:obj를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:obj' });
      expect(result.format).toBe('obj');
    });

    it('format:usdz를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'format:usdz' });
      expect(result.format).toBe('usdz');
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

  describe('Boolean 파라미터 파싱', () => {
    it('optimize를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'optimize' });
      expect(result.optimize).toBe(true);
    });

    it('compress를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'compress' });
      expect(result.compress).toBe(true);
    });

    it('center를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'center' });
      expect(result.center).toBe(true);
    });

    it('animations를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'animations' });
      expect(result.animations).toBe(true);
    });

    it('materialsOnly를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'materialsOnly' });
      expect(result.materialsOnly).toBe(true);
    });

    it('thumbnail을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'thumbnail' });
      expect(result.thumbnail).toBe(true);
    });
  });

  describe('Quality 파라미터 파싱', () => {
    it('quality:100을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:100' });
      expect(result.quality).toBe(100);
    });

    it('quality:85를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:85' });
      expect(result.quality).toBe(85);
    });

    it('quality:1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'quality:1' });
      expect(result.quality).toBe(1);
    });

    it('quality:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:0' });
      expect(result.quality).toBeUndefined();
    });

    it('quality:101은 무시해야 함 (범위 초과)', () => {
      const result = parser.parse({ transform: 'quality:101' });
      expect(result.quality).toBeUndefined();
    });

    it('음수 quality는 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:-10' });
      expect(result.quality).toBeUndefined();
    });

    it('잘못된 quality(NaN)는 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:abc' });
      expect(result.quality).toBeUndefined();
    });
  });

  describe('Decimation 파라미터 파싱', () => {
    it('decimation:1.0을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'decimation:1.0' });
      expect(result.decimation).toBe(1.0);
    });

    it('decimation:0.5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'decimation:0.5' });
      expect(result.decimation).toBe(0.5);
    });

    it('decimation:0.1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'decimation:0.1' });
      expect(result.decimation).toBe(0.1);
    });

    it('decimation:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'decimation:0' });
      expect(result.decimation).toBeUndefined();
    });

    it('decimation:1.1은 무시해야 함 (범위 초과)', () => {
      const result = parser.parse({ transform: 'decimation:1.1' });
      expect(result.decimation).toBeUndefined();
    });

    it('음수 decimation은 무시해야 함', () => {
      const result = parser.parse({ transform: 'decimation:-0.5' });
      expect(result.decimation).toBeUndefined();
    });
  });

  describe('TextureSize 파라미터 파싱', () => {
    it('textureSize:2048을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureSize:2048' });
      expect(result.textureSize).toBe(2048);
    });

    it('textureSize:1024를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureSize:1024' });
      expect(result.textureSize).toBe(1024);
    });

    it('textureSize:512를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureSize:512' });
      expect(result.textureSize).toBe(512);
    });

    it('textureSize:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'textureSize:0' });
      expect(result.textureSize).toBeUndefined();
    });

    it('음수 textureSize는 무시해야 함', () => {
      const result = parser.parse({ transform: 'textureSize:-1024' });
      expect(result.textureSize).toBeUndefined();
    });
  });

  describe('TextureFormat 파라미터 파싱', () => {
    it('textureFormat:png를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureFormat:png' });
      expect(result.textureFormat).toBe('png');
    });

    it('textureFormat:jpg를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureFormat:jpg' });
      expect(result.textureFormat).toBe('jpg');
    });

    it('textureFormat:webp를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureFormat:webp' });
      expect(result.textureFormat).toBe('webp');
    });

    it('textureFormat:basis를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureFormat:basis' });
      expect(result.textureFormat).toBe('basis');
    });

    it('textureFormat:ktx2를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureFormat:ktx2' });
      expect(result.textureFormat).toBe('ktx2');
    });

    it('잘못된 textureFormat은 무시해야 함', () => {
      const result = parser.parse({ transform: 'textureFormat:invalid' });
      expect(result.textureFormat).toBeUndefined();
    });
  });

  describe('TextureQuality 파라미터 파싱', () => {
    it('textureQuality:100을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureQuality:100' });
      expect(result.textureQuality).toBe(100);
    });

    it('textureQuality:85를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'textureQuality:85' });
      expect(result.textureQuality).toBe(85);
    });

    it('textureQuality:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'textureQuality:0' });
      expect(result.textureQuality).toBeUndefined();
    });

    it('textureQuality:101은 무시해야 함 (범위 초과)', () => {
      const result = parser.parse({ transform: 'textureQuality:101' });
      expect(result.textureQuality).toBeUndefined();
    });
  });

  describe('CameraAngle 파라미터 파싱', () => {
    it('cameraAngle:front를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'cameraAngle:front' });
      expect(result.cameraAngle).toBe('front');
    });

    it('cameraAngle:back을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'cameraAngle:back' });
      expect(result.cameraAngle).toBe('back');
    });

    it('cameraAngle:left를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'cameraAngle:left' });
      expect(result.cameraAngle).toBe('left');
    });

    it('cameraAngle:right를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'cameraAngle:right' });
      expect(result.cameraAngle).toBe('right');
    });

    it('cameraAngle:top을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'cameraAngle:top' });
      expect(result.cameraAngle).toBe('top');
    });

    it('cameraAngle:bottom을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'cameraAngle:bottom' });
      expect(result.cameraAngle).toBe('bottom');
    });

    it('cameraAngle:iso를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'cameraAngle:iso' });
      expect(result.cameraAngle).toBe('iso');
    });

    it('잘못된 cameraAngle은 무시해야 함', () => {
      const result = parser.parse({ transform: 'cameraAngle:invalid' });
      expect(result.cameraAngle).toBeUndefined();
    });
  });

  describe('BackgroundColor 파라미터 파싱', () => {
    it('backgroundColor:#ffffff를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'backgroundColor:#ffffff' });
      expect(result.backgroundColor).toBe('#ffffff');
    });

    it('backgroundColor:#000000을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'backgroundColor:#000000' });
      expect(result.backgroundColor).toBe('#000000');
    });

    it('backgroundColor:transparent를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'backgroundColor:transparent' });
      expect(result.backgroundColor).toBe('transparent');
    });

    it('backgroundColor:#fff를 올바르게 파싱해야 함 (3자리)', () => {
      const result = parser.parse({ transform: 'backgroundColor:#fff' });
      expect(result.backgroundColor).toBe('#fff');
    });
  });

  describe('Scale 파라미터 파싱', () => {
    it('scale:2.0을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'scale:2.0' });
      expect(result.scale).toBe(2.0);
    });

    it('scale:0.5를 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'scale:0.5' });
      expect(result.scale).toBe(0.5);
    });

    it('scale:1을 올바르게 파싱해야 함', () => {
      const result = parser.parse({ transform: 'scale:1' });
      expect(result.scale).toBe(1);
    });

    it('scale:0은 무시해야 함', () => {
      const result = parser.parse({ transform: 'scale:0' });
      expect(result.scale).toBeUndefined();
    });

    it('음수 scale은 무시해야 함', () => {
      const result = parser.parse({ transform: 'scale:-1' });
      expect(result.scale).toBeUndefined();
    });
  });

  describe('복합 쿼리 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'format:glb,optimize,compress,quality:85',
      });
      expect(result).toEqual({
        format: 'glb',
        optimize: true,
        compress: true,
        quality: 85,
      });
    });

    it('복잡한 복합 쿼리를 올바르게 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'format:gltf,optimize,compress,quality:90,decimation:0.8,textureSize:1024,textureFormat:webp,textureQuality:85,thumbnail,cameraAngle:iso,scale:1.5,center',
      });
      expect(result).toEqual({
        format: 'gltf',
        optimize: true,
        compress: true,
        quality: 90,
        decimation: 0.8,
        textureSize: 1024,
        textureFormat: 'webp',
        textureQuality: 85,
        thumbnail: true,
        cameraAngle: 'iso',
        scale: 1.5,
        center: true,
      });
    });

    it('공백이 포함된 쿼리를 올바르게 처리해야 함', () => {
      const result = parser.parse({
        transform: 'format:glb, optimize, quality:85',
      });
      expect(result).toEqual({
        format: 'glb',
        optimize: true,
        quality: 85,
      });
    });

    it('잘못된 파라미터는 무시하고 유효한 것만 파싱해야 함', () => {
      const result = parser.parse({
        transform:
          'format:glb,invalid:value,quality:85,format:invalid,optimize',
      });
      expect(result).toEqual({
        format: 'glb',
        quality: 85,
        optimize: true,
      });
    });
  });

  describe('엣지 케이스', () => {
    it('알 수 없는 키는 무시해야 함', () => {
      const result = parser.parse({ transform: 'unknown:value' });
      expect(result).toEqual({});
    });

    it('빈 값은 무시해야 함', () => {
      const result = parser.parse({ transform: 'quality:' });
      expect(result.quality).toBeUndefined();
    });

    it('콜론만 있는 경우 무시해야 함', () => {
      const result = parser.parse({ transform: ':' });
      expect(result).toEqual({});
    });

    it('연속된 콤마는 무시해야 함', () => {
      const result = parser.parse({ transform: 'format:glb,,optimize' });
      expect(result).toEqual({
        format: 'glb',
        optimize: true,
      });
    });
  });
});

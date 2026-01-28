import { describe, expect, it } from 'vitest';
import { buildS3Key } from '../s3-key.util';

describe('buildS3Key', () => {
  describe('default 스토리지', () => {
    it('default- prefix를 추가해야 함', () => {
      // CloudFront origin path: /cdn/v1/default
      // filePath에 이미 organizationId 포함: "c7634062.../landing-page/fox.jpg"
      const result = buildS3Key(
        'default',
        'c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg',
      );
      expect(result).toBe(
        'default-c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg',
      );
    });

    it('organization이 없어도 default- prefix를 추가해야 함', () => {
      const result = buildS3Key('default', 'org-123/images/photo.jpg');
      expect(result).toBe('default-org-123/images/photo.jpg');
    });

    it('다양한 파일 경로를 처리해야 함', () => {
      expect(buildS3Key('default', 'org-123/test.png')).toBe(
        'default-org-123/test.png',
      );
      expect(buildS3Key('default', 'org-456/folder/subfolder/file.pdf')).toBe(
        'default-org-456/folder/subfolder/file.pdf',
      );
      expect(buildS3Key('default', 'org-789/audio/song.mp3')).toBe(
        'default-org-789/audio/song.mp3',
      );
    });

    it('루트 파일을 처리해야 함', () => {
      expect(buildS3Key('default', 'org-123/file.jpg')).toBe(
        'default-org-123/file.jpg',
      );
    });
  });

  describe('user-s3 스토리지', () => {
    it('filePath에서 organizationId를 제거해야 함', () => {
      // CloudFront origin path: /cdn/v1/user-s3/{organizationId}
      // filePath: "org-456/landing-page/fox.jpg" → "landing-page/fox.jpg"
      const result = buildS3Key('user-s3', 'org-456/landing-page/fox.jpg');
      expect(result).toBe('landing-page/fox.jpg');
    });

    it('organization이 없어도 organizationId를 제거해야 함', () => {
      const result = buildS3Key('user-s3', 'org-123/images/photo.jpg');
      expect(result).toBe('images/photo.jpg');
    });

    it('다양한 파일 경로를 처리해야 함', () => {
      expect(buildS3Key('user-s3', 'org-123/test.png')).toBe('test.png');
      expect(buildS3Key('user-s3', 'org-456/folder/subfolder/file.pdf')).toBe(
        'folder/subfolder/file.pdf',
      );
      expect(buildS3Key('user-s3', 'org-789/deep/nested/path/file.jpg')).toBe(
        'deep/nested/path/file.jpg',
      );
    });

    it('UUID 형식의 organizationId를 제거해야 함', () => {
      const result = buildS3Key(
        'user-s3',
        'c7634062-8152-4777-a7e0-11c6b2956f59/assets/logo.png',
      );
      expect(result).toBe('assets/logo.png');
    });

    it('루트 파일을 처리해야 함', () => {
      const result = buildS3Key('user-s3', 'org-456/file.jpg');
      expect(result).toBe('file.jpg');
    });
  });

  describe('기타 스토리지 타입', () => {
    it('알 수 없는 storageType은 filePath만 반환해야 함', () => {
      const result = buildS3Key('unknown', 'images/photo.jpg');
      expect(result).toBe('images/photo.jpg');
    });
  });

  describe('엣지 케이스', () => {
    it('빈 filePath를 처리해야 함', () => {
      expect(buildS3Key('default', '')).toBe('default-');
      expect(buildS3Key('user-s3', '')).toBe('');
    });

    it('organizationId만 있는 경우 처리해야 함 (user-s3)', () => {
      expect(buildS3Key('user-s3', 'org-123')).toBe('');
      expect(buildS3Key('user-s3', 'org-456/')).toBe('');
    });

    it('특수 문자가 포함된 파일 경로를 처리해야 함', () => {
      const specialPathDefault = 'org-123/files/image (1).jpg';
      expect(buildS3Key('default', specialPathDefault)).toBe(
        `default-${specialPathDefault}`,
      );

      const specialPathUserS3 = 'org-123/files/image (1).jpg';
      expect(buildS3Key('user-s3', specialPathUserS3)).toBe(
        'files/image (1).jpg',
      );
    });

    it('한글이 포함된 파일 경로를 처리해야 함', () => {
      const koreanPathDefault = 'org-456/프로젝트/이미지.jpg';
      expect(buildS3Key('default', koreanPathDefault)).toBe(
        `default-${koreanPathDefault}`,
      );

      const koreanPathUserS3 = 'org-456/프로젝트/이미지.jpg';
      expect(buildS3Key('user-s3', koreanPathUserS3)).toBe(
        '프로젝트/이미지.jpg',
      );
    });

    it('슬래시가 여러 개 있는 경로를 처리해야 함', () => {
      const deepPath = 'org-123/a/b/c/d/e/file.jpg';
      expect(buildS3Key('default', deepPath)).toBe(`default-${deepPath}`);
      expect(buildS3Key('user-s3', deepPath)).toBe('a/b/c/d/e/file.jpg');
    });
  });
});

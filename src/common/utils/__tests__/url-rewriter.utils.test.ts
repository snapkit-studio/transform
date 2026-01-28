import { describe, expect, it } from 'vitest';
import { rewriteCdnUrl } from '../url-rewriter.utils';

describe('URL Rewriter 유틸리티', () => {
  describe('resourceType 자동 주입', () => {
    it('이미지 확장자(.jpg)가 있는 URL에 resourceType을 자동 주입해야 함', () => {
      const input = '/cdn/v1/default/org-123/file.jpg';
      const expected = '/cdn/v1/default/image/org-123/file.jpg';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('이미지 확장자(.png)가 있는 URL에 resourceType을 자동 주입해야 함', () => {
      const input =
        '/cdn/v1/user-s3/0b4589e1-4ff3-4650-98e7-4a81c4e6a5c7/images/detail-page.png';
      const expected =
        '/cdn/v1/user-s3/image/0b4589e1-4ff3-4650-98e7-4a81c4e6a5c7/images/detail-page.png';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('비디오 확장자(.mp4)가 있는 URL에 resourceType을 자동 주입해야 함', () => {
      const input = '/cdn/v1/default/org-123/videos/demo.mp4';
      const expected = '/cdn/v1/default/video/org-123/videos/demo.mp4';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('문서 확장자(.pdf)가 있는 URL에 resourceType을 자동 주입해야 함', () => {
      const input = '/cdn/v1/user-s3/org-456/docs/guide.pdf';
      const expected = '/cdn/v1/user-s3/document/org-456/docs/guide.pdf';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('오디오 확장자(.mp3)가 있는 URL에 resourceType을 자동 주입해야 함', () => {
      const input = '/cdn/v1/default/org-789/sounds/effect.mp3';
      const expected = '/cdn/v1/default/audio/org-789/sounds/effect.mp3';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('폰트 확장자(.woff2)가 있는 URL에 resourceType을 자동 주입해야 함', () => {
      const input = '/cdn/v1/user-s3/org-111/fonts/custom.woff2';
      const expected = '/cdn/v1/user-s3/font/org-111/fonts/custom.woff2';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('Lottie 확장자(.json)가 있는 URL에 resourceType을 자동 주입해야 함', () => {
      const input = '/cdn/v1/default/org-222/animations/loading.json';
      const expected = '/cdn/v1/default/lottie/org-222/animations/loading.json';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });
  });

  describe('경로에 폴더명으로 resourceType과 동일한 이름이 있는 경우', () => {
    it('경로에 "image" 폴더가 있어도 확장자로 resourceType을 주입해야 함', () => {
      const input = '/cdn/v1/user-s3/org-123/images/file.png';
      const expected = '/cdn/v1/user-s3/image/org-123/images/file.png';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('경로에 "video" 폴더가 있어도 확장자로 resourceType을 주입해야 함', () => {
      const input = '/cdn/v1/default/org-456/videos/demo.mp4';
      const expected = '/cdn/v1/default/video/org-456/videos/demo.mp4';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('경로에 "document" 폴더가 있어도 확장자로 resourceType을 주입해야 함', () => {
      const input = '/cdn/v1/user-s3/org-789/documents/guide.pdf';
      const expected = '/cdn/v1/user-s3/document/org-789/documents/guide.pdf';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });
  });

  describe('쿼리 파라미터 처리', () => {
    it('쿼리 파라미터가 있는 URL도 정상적으로 재작성해야 함', () => {
      const input = '/cdn/v1/default/org-123/file.jpg?w=800&h=600';
      const expected = '/cdn/v1/default/image/org-123/file.jpg?w=800&h=600';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('쿼리 파라미터가 있고 확장자가 있으면 resourceType을 주입해야 함', () => {
      const input = '/cdn/v1/user-s3/org-456/file.png?transform=w:400';
      const expected = '/cdn/v1/user-s3/image/org-456/file.png?transform=w:400';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('복잡한 쿼리 파라미터도 유지해야 함', () => {
      const input =
        '/cdn/v1/default/org-789/photo.webp?transform=w:1200,ar:16-9,c:fill&dpr=2';
      const expected =
        '/cdn/v1/default/image/org-789/photo.webp?transform=w:1200,ar:16-9,c:fill&dpr=2';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });
  });

  describe('다양한 storageType 지원', () => {
    it('default storageType을 정상 처리해야 함', () => {
      const input = '/cdn/v1/default/org-123/file.jpg';
      const expected = '/cdn/v1/default/image/org-123/file.jpg';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('user-s3 storageType을 정상 처리해야 함', () => {
      const input = '/cdn/v1/user-s3/org-456/file.png';
      const expected = '/cdn/v1/user-s3/image/org-456/file.png';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });
  });

  describe('Edge Cases 처리', () => {
    it('/cdn/v1/로 시작하지 않는 URL은 변경하지 않아야 함', () => {
      const input = '/api/v1/users';
      const expected = '/api/v1/users';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('storageType이 유효하지 않은 경우 변경하지 않아야 함', () => {
      const input = '/cdn/v1/invalid-storage/org-123/file.jpg';
      const expected = '/cdn/v1/invalid-storage/org-123/file.jpg';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('확장자가 없는 URL은 _unknown_ 마커를 주입해야 함', () => {
      const input = '/cdn/v1/default/org-123/folder';
      const expected = '/cdn/v1/default/_unknown_/org-123/folder';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('지원하지 않는 확장자는 _unknown_ 마커를 주입해야 함', () => {
      const input = '/cdn/v1/default/org-123/file.unknown';
      const expected = '/cdn/v1/default/_unknown_/org-123/file.unknown';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('pathParts가 부족한 경우 변경하지 않아야 함', () => {
      const input = '/cdn/v1/default';
      const expected = '/cdn/v1/default';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('빈 문자열을 입력하면 그대로 반환해야 함', () => {
      const input = '';
      const expected = '';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });
  });

  describe('복잡한 경로 처리', () => {
    it('깊은 디렉터리 구조도 정상 처리해야 함', () => {
      const input =
        '/cdn/v1/default/org-123/projects/2024/january/photos/image.jpg';
      const expected =
        '/cdn/v1/default/image/org-123/projects/2024/january/photos/image.jpg';

      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('UUID가 포함된 경로도 정상 처리해야 함', () => {
      const input =
        '/cdn/v1/user-s3/0b4589e1-4ff3-4650-98e7-4a81c4e6a5c7/assets/logo.svg';
      const expected =
        '/cdn/v1/user-s3/image/0b4589e1-4ff3-4650-98e7-4a81c4e6a5c7/assets/logo.svg';

      // SVG는 IMAGE로 매핑됨
      expect(rewriteCdnUrl(input)).toBe(expected);
    });

    it('파일명에 점이 여러 개 있어도 정상 처리해야 함', () => {
      const input = '/cdn/v1/default/org-789/files/my.project.backup.tar.gz';
      const expected =
        '/cdn/v1/default/_unknown_/org-789/files/my.project.backup.tar.gz';

      // .gz는 지원하지 않는 확장자이므로 _unknown_ 마커 주입
      expect(rewriteCdnUrl(input)).toBe(expected);
    });
  });

  describe('다양한 확장자별 resourceType 매핑', () => {
    const testCases = [
      // 이미지
      { ext: 'jpg', type: 'image' },
      { ext: 'jpeg', type: 'image' },
      { ext: 'png', type: 'image' },
      { ext: 'gif', type: 'image' },
      { ext: 'webp', type: 'image' },
      { ext: 'svg', type: 'image' }, // SVG는 IMAGE로 매핑됨
      { ext: 'avif', type: 'image' },

      // 비디오
      { ext: 'mp4', type: 'video' },
      { ext: 'webm', type: 'video' },
      { ext: 'mov', type: 'video' },

      // 오디오
      { ext: 'mp3', type: 'audio' },
      { ext: 'wav', type: 'audio' },
      { ext: 'ogg', type: 'audio' },

      // 문서
      { ext: 'pdf', type: 'document' },
      { ext: 'doc', type: 'document' },
      { ext: 'docx', type: 'document' },

      // 폰트
      { ext: 'woff', type: 'font' },
      { ext: 'woff2', type: 'font' },
      { ext: 'ttf', type: 'font' },

      // Lottie
      { ext: 'json', type: 'lottie' },

      // 스프레드시트
      { ext: 'csv', type: 'spreadsheet' },
      { ext: 'xlsx', type: 'spreadsheet' },
    ];

    testCases.forEach(({ ext, type }) => {
      it(`${ext} 확장자는 ${type} resourceType으로 매핑되어야 함`, () => {
        const input = `/cdn/v1/default/org-123/file.${ext}`;
        const expected = `/cdn/v1/default/${type}/org-123/file.${ext}`;

        expect(rewriteCdnUrl(input)).toBe(expected);
      });
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { UrlParser } from '../url-parser';

describe('UrlParser', () => {
  let parser: UrlParser;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UrlParser],
    }).compile();

    parser = module.get<UrlParser>(UrlParser);
  });

  describe('extractUrlPath', () => {
    it('쿼리스트링을 제거해야 합니다', () => {
      const result = parser.extractUrlPath(
        '/cdn/v1/image/myorg/file.jpg?w=800&h=600',
      );
      expect(result).toBe('/cdn/v1/image/myorg/file.jpg');
    });

    it('쿼리스트링이 없으면 원본을 반환해야 합니다', () => {
      const result = parser.extractUrlPath('/cdn/v1/image/myorg/file.jpg');
      expect(result).toBe('/cdn/v1/image/myorg/file.jpg');
    });

    it('빈 쿼리스트링을 처리해야 합니다', () => {
      const result = parser.extractUrlPath('/cdn/v1/image/myorg/file.jpg?');
      expect(result).toBe('/cdn/v1/image/myorg/file.jpg');
    });

    it('복잡한 쿼리스트링을 처리해야 합니다', () => {
      const result = parser.extractUrlPath(
        '/cdn/v1/image/myorg/file.jpg?w=800&h=600&format=webp&quality=90',
      );
      expect(result).toBe('/cdn/v1/image/myorg/file.jpg');
    });
  });

  describe('parseCdnUrlPath', () => {
    it('올바른 CDN 경로를 파싱해야 합니다', () => {
      const result = parser.parseCdnUrlPath('/cdn/v1/image/myorg/file.jpg');
      expect(result).toEqual({
        organizationName: 'myorg',
        remainingPath: 'file.jpg',
      });
    });

    it('디렉토리가 포함된 경로를 파싱해야 합니다', () => {
      const result = parser.parseCdnUrlPath(
        '/cdn/v1/image/myorg/dir1/dir2/file.jpg',
      );
      expect(result).toEqual({
        organizationName: 'myorg',
        remainingPath: 'dir1/dir2/file.jpg',
      });
    });

    it('organization name에 특수문자가 있어도 파싱해야 합니다', () => {
      const result = parser.parseCdnUrlPath(
        '/cdn/v1/image/my-org_123/file.jpg',
      );
      expect(result).toEqual({
        organizationName: 'my-org_123',
        remainingPath: 'file.jpg',
      });
    });

    it('파일명에 특수문자가 있어도 파싱해야 합니다', () => {
      const result = parser.parseCdnUrlPath(
        '/cdn/v1/image/myorg/my-file_123.jpg',
      );
      expect(result).toEqual({
        organizationName: 'myorg',
        remainingPath: 'my-file_123.jpg',
      });
    });

    it('잘못된 형식의 경로는 빈 값을 반환해야 합니다', () => {
      const result = parser.parseCdnUrlPath('/invalid/path');
      expect(result).toEqual({
        organizationName: '',
        remainingPath: '',
      });
    });

    it('organization name이 없으면 빈 값을 반환해야 합니다', () => {
      const result = parser.parseCdnUrlPath('/cdn/v1/image//file.jpg');
      expect(result).toEqual({
        organizationName: '',
        remainingPath: '',
      });
    });

    it('파일 경로가 없으면 빈 값을 반환해야 합니다', () => {
      const result = parser.parseCdnUrlPath('/cdn/v1/image/myorg/');
      expect(result).toEqual({
        organizationName: '',
        remainingPath: '',
      });
    });

    it('매우 깊은 디렉토리 구조를 파싱해야 합니다', () => {
      const result = parser.parseCdnUrlPath(
        '/cdn/v1/image/myorg/a/b/c/d/e/f/file.jpg',
      );
      expect(result).toEqual({
        organizationName: 'myorg',
        remainingPath: 'a/b/c/d/e/f/file.jpg',
      });
    });
  });

  describe('extractImagePath', () => {
    it('전체 URL에서 이미지 경로를 추출해야 합니다', () => {
      const result = parser.extractImagePath(
        '/cdn/v1/image/myorg/dir/file.jpg?w=800',
      );
      expect(result).toBe('dir/file.jpg');
    });

    it('쿼리스트링이 없어도 이미지 경로를 추출해야 합니다', () => {
      const result = parser.extractImagePath('/cdn/v1/image/myorg/file.jpg');
      expect(result).toBe('file.jpg');
    });

    it('복잡한 경로와 쿼리스트링을 처리해야 합니다', () => {
      const result = parser.extractImagePath(
        '/cdn/v1/image/myorg/dir1/dir2/dir3/file.jpg?w=800&h=600&format=webp',
      );
      expect(result).toBe('dir1/dir2/dir3/file.jpg');
    });

    it('잘못된 URL은 빈 문자열을 반환해야 합니다', () => {
      const result = parser.extractImagePath('/invalid/path?w=800');
      expect(result).toBe('');
    });
  });
});

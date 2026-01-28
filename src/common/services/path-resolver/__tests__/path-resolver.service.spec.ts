import { Test, TestingModule } from '@nestjs/testing';
import { PathResolverService } from '../path-resolver.service';

describe('PathResolverService', () => {
  let service: PathResolverService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PathResolverService],
    }).compile();

    service = module.get<PathResolverService>(PathResolverService);
  });

  describe('parseCdnPath', () => {
    it('단일 레벨 경로를 올바르게 파싱해야 함', () => {
      // Given: "organization/blurhash.png"
      const fullPath = 'organization/blurhash.png';

      // When
      const result = service.parseCdnPath(fullPath);

      // Then
      expect(result).toEqual({
        organizationId: 'organization',
        directoryPath: '',
        fileName: 'blurhash.png',
      });
    });

    it('다중 레벨 경로를 올바르게 파싱해야 함', () => {
      // Given: "organization/project1/assets/icon.png"
      const fullPath = 'organization/project1/assets/icon.png';

      // When
      const result = service.parseCdnPath(fullPath);

      // Then
      expect(result).toEqual({
        organizationId: 'organization',
        directoryPath: 'project1/assets',
        fileName: 'icon.png',
      });
    });

    it('깊은 중첩 경로를 올바르게 파싱해야 함', () => {
      // Given: "org/proj/sub1/sub2/sub3/image.jpg"
      const fullPath = 'org/proj/sub1/sub2/sub3/image.jpg';

      // When
      const result = service.parseCdnPath(fullPath);

      // Then
      expect(result).toEqual({
        organizationId: 'org',
        directoryPath: 'proj/sub1/sub2/sub3',
        fileName: 'image.jpg',
      });
    });

    it('경로에 빈 세그먼트가 있어도 올바르게 필터링해야 함', () => {
      // Given: "organization//project//file.png" (빈 세그먼트 포함)
      const fullPath = 'organization//project//file.png';

      // When
      const result = service.parseCdnPath(fullPath);

      // Then
      expect(result).toEqual({
        organizationId: 'organization',
        directoryPath: 'project',
        fileName: 'file.png',
      });
    });

    it('특수 문자가 포함된 파일명을 올바르게 파싱해야 함', () => {
      // Given: 특수 문자 포함 파일명
      const fullPath = 'org/path/my-file_name (1).jpg';

      // When
      const result = service.parseCdnPath(fullPath);

      // Then
      expect(result).toEqual({
        organizationId: 'org',
        directoryPath: 'path',
        fileName: 'my-file_name (1).jpg',
      });
    });

    it('한글 파일명을 올바르게 파싱해야 함', () => {
      // Given: 한글 파일명
      const fullPath = 'org/프로젝트/이미지.png';

      // When
      const result = service.parseCdnPath(fullPath);

      // Then
      expect(result).toEqual({
        organizationId: 'org',
        directoryPath: '프로젝트',
        fileName: '이미지.png',
      });
    });

    it('최소 경로(조직명/파일명)에서 작동해야 함', () => {
      // Given: 최소 경로
      const fullPath = 'org/file.jpg';

      // When
      const result = service.parseCdnPath(fullPath);

      // Then
      expect(result).toEqual({
        organizationId: 'org',
        directoryPath: '',
        fileName: 'file.jpg',
      });
    });
  });

  describe('buildS3Key', () => {
    it('단일 레벨 경로의 S3 키를 올바르게 생성해야 함', () => {
      // Given
      const organizationName = 'organization';
      const directoryPath = '';
      const fileName = 'blurhash.png';

      // When
      const result = service.buildS3Key(
        organizationName,
        directoryPath,
        fileName,
      );

      // Then
      expect(result).toBe('default-organization/blurhash.png');
    });

    it('다중 레벨 경로의 S3 키를 올바르게 생성해야 함', () => {
      // Given
      const organizationName = 'organization';
      const directoryPath = 'project1/assets';
      const fileName = 'icon.png';

      // When
      const result = service.buildS3Key(
        organizationName,
        directoryPath,
        fileName,
      );

      // Then
      expect(result).toBe('default-organization/project1/assets/icon.png');
    });

    it('특수 문자가 포함된 경로를 URL 인코딩해야 함', () => {
      // Given: 특수 문자 포함
      const organizationName = 'org';
      const directoryPath = 'my project/assets';
      const fileName = 'my-file (1).jpg';

      // When
      const result = service.buildS3Key(
        organizationName,
        directoryPath,
        fileName,
      );

      // Then
      expect(result).toBe('default-org/my%20project/assets/my-file%20(1).jpg');
    });

    it('한글 경로를 URL 인코딩해야 함', () => {
      // Given: 한글 포함
      const organizationName = 'org';
      const directoryPath = '프로젝트/이미지';
      const fileName = '사진.png';

      // When
      const result = service.buildS3Key(
        organizationName,
        directoryPath,
        fileName,
      );

      // Then
      // 한글은 URL 인코딩되어야 함
      expect(result).toContain('default-org/');
      expect(result).toContain('%'); // URL 인코딩 문자 포함 확인
    });

    it('조직명에는 default- 접두사를 추가해야 함', () => {
      // Given
      const organizationName = 'testorg';
      const directoryPath = '';
      const fileName = 'file.jpg';

      // When
      const result = service.buildS3Key(
        organizationName,
        directoryPath,
        fileName,
      );

      // Then
      expect(result).toMatch(/^default-testorg\//);
    });

    it('빈 디렉터리 경로를 올바르게 처리해야 함', () => {
      // Given: 빈 디렉터리 경로
      const organizationName = 'org';
      const directoryPath = '';
      const fileName = 'file.jpg';

      // When
      const result = service.buildS3Key(
        organizationName,
        directoryPath,
        fileName,
      );

      // Then
      expect(result).toBe('default-org/file.jpg');
      expect(result).not.toContain('//'); // 이중 슬래시 없어야 함
    });

    it('슬래시로 구분된 여러 경로 세그먼트를 올바르게 처리해야 함', () => {
      // Given
      const organizationName = 'org';
      const directoryPath = 'a/b/c/d';
      const fileName = 'file.jpg';

      // When
      const result = service.buildS3Key(
        organizationName,
        directoryPath,
        fileName,
      );

      // Then
      expect(result).toBe('default-org/a/b/c/d/file.jpg');
    });
  });

  describe('parseCdnPath와 buildS3Key 통합', () => {
    it('파싱 후 S3 키 생성이 일관되게 작동해야 함', () => {
      // Given
      const originalPath = 'organization/project/assets/image.png';

      // When: 경로 파싱
      const parsed = service.parseCdnPath(originalPath);

      // Then: S3 키 생성
      const s3Key = service.buildS3Key(
        parsed.organizationId,
        parsed.directoryPath,
        parsed.fileName,
      );

      // 예상되는 형식
      expect(s3Key).toBe('default-organization/project/assets/image.png');
    });

    it('특수 문자 포함 경로가 파싱-빌드 사이클을 거쳐도 올바르게 처리되어야 함', () => {
      // Given
      const originalPath = 'org/my project/file (1).jpg';

      // When
      const parsed = service.parseCdnPath(originalPath);
      const s3Key = service.buildS3Key(
        parsed.organizationId,
        parsed.directoryPath,
        parsed.fileName,
      );

      // Then
      expect(s3Key).toContain('default-org/');
      expect(s3Key).toContain('my%20project'); // 공백 인코딩
      expect(s3Key).toContain('file%20(1).jpg'); // 괄호 인코딩
    });
  });

  describe('extractS3KeyFromCdnRequest', () => {
    it('기본 이미지 경로에서 S3 키를 추출해야 함', () => {
      // Given: /cdn/v1/image/org/dir/file.jpg
      const mockRequest = {
        url: '/cdn/v1/image/org/dir/file.jpg',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'image');

      // Then
      expect(result).toBe('default-org/dir/file.jpg');
    });

    it('쿼리스트링이 있는 경로를 처리해야 함', () => {
      // Given: 쿼리스트링 포함
      const mockRequest = {
        url: '/cdn/v1/image/org/file.jpg?transform=w:800,h:600',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'image');

      // Then
      expect(result).toBe('default-org/file.jpg');
    });

    it('다른 리소스 타입(video)을 처리해야 함', () => {
      // Given: video 리소스
      const mockRequest = {
        url: '/cdn/v1/video/org/videos/sample.mp4',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'video');

      // Then
      expect(result).toBe('default-org/videos/sample.mp4');
    });

    it('다른 리소스 타입(audio)을 처리해야 함', () => {
      // Given: audio 리소스
      const mockRequest = {
        url: '/cdn/v1/audio/org/sounds/music.mp3',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'audio');

      // Then
      expect(result).toBe('default-org/sounds/music.mp3');
    });

    it('다중 레벨 디렉터리 경로를 처리해야 함', () => {
      // Given: 깊은 중첩 경로
      const mockRequest = {
        url: '/cdn/v1/image/org/proj/assets/images/deep/file.jpg',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'image');

      // Then
      expect(result).toBe('default-org/proj/assets/images/deep/file.jpg');
    });

    it('특수 문자와 한글 파일명을 처리해야 함', () => {
      // Given: 특수 문자 및 한글 포함
      const mockRequest = {
        url: '/cdn/v1/image/org/프로젝트/파일 (1).jpg',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'image');

      // Then
      expect(result).toContain('default-org/');
      expect(result).toContain('%'); // URL 인코딩 확인
    });

    it('최소 경로(조직명/파일명)를 처리해야 함', () => {
      // Given: 최소 경로
      const mockRequest = {
        url: '/cdn/v1/image/org/file.jpg',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'image');

      // Then
      expect(result).toBe('default-org/file.jpg');
    });

    it('잘못된 경로 형식에 대해 빈 문자열을 반환해야 함', () => {
      // Given: 잘못된 형식
      const mockRequest = {
        url: '/invalid/path',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'image');

      // Then
      expect(result).toBe('');
    });

    it('리소스 타입이 일치하지 않는 경로에 대해 빈 문자열을 반환해야 함', () => {
      // Given: image 경로인데 video로 요청
      const mockRequest = {
        url: '/cdn/v1/image/org/file.jpg',
      } as any;

      // When
      const result = service.extractS3KeyFromCdnRequest(mockRequest, 'video');

      // Then
      expect(result).toBe('');
    });
  });
});

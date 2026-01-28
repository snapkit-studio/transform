import { BaseTransformResult } from '@/common/transform/transform.types';
import { ResourceResponseBuilder } from '../resource-response.builder';

describe('ResourceResponseBuilder', () => {
  let builder: ResourceResponseBuilder;
  let mockReply: any;

  beforeEach(() => {
    builder = new ResourceResponseBuilder();
    mockReply = {
      header: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as any;
  });

  describe('정상 변환 시', () => {
    it('isOriginal이 false일 때 변환 실패 헤더가 없어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/webp',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'test.jpg');

      expect(mockReply.header).toHaveBeenCalledWith(
        'Content-Type',
        'image/webp',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'Cache-Control',
        'public, max-age=31536000, immutable',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Transform-Failed',
        'false',
      );
      expect(mockReply.header).not.toHaveBeenCalledWith(
        'X-Transform-Original',
        expect.anything(),
      );
      expect(mockReply.header).not.toHaveBeenCalledWith(
        'X-Transform-Reason',
        expect.anything(),
      );
    });
  });

  describe('변환 실패 시', () => {
    it('파일 크기 초과로 원본 반환 시 3가지 헤더가 모두 추가되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/jpeg',
        isOriginal: true,
        failureReason: 'file-size-exceeded',
      };

      builder.send(mockReply, result, 'test.jpg');

      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Original',
        'true',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Transform-Failed',
        'true',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Reason',
        'file-size-exceeded',
      );
    });

    it('타임아웃으로 원본 반환 시 3가지 헤더가 모두 추가되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'audio/mp3',
        isOriginal: true,
        failureReason: 'timeout',
      };

      builder.send(mockReply, result, 'test.mp3');

      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Original',
        'true',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Transform-Failed',
        'true',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Reason',
        'timeout',
      );
    });

    it('변환 에러로 원본 반환 시 3가지 헤더가 모두 추가되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'video/mp4',
        isOriginal: true,
        failureReason: 'transform-failed',
      };

      builder.send(mockReply, result, 'test.mp4');

      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Original',
        'true',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Transform-Failed',
        'true',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Reason',
        'transform-failed',
      );
    });

    it('isOriginal이 true이지만 failureReason이 없을 때는 실패 헤더가 없어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/png',
        isOriginal: true,
      };

      builder.send(mockReply, result, 'test.png');

      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Transform-Failed',
        'false',
      );
      expect(mockReply.header).not.toHaveBeenCalledWith(
        'X-Transform-Original',
        expect.anything(),
      );
      expect(mockReply.header).not.toHaveBeenCalledWith(
        'X-Transform-Reason',
        expect.anything(),
      );
    });

    it('failureMessage가 있으면 X-Transform-Message 헤더가 추가되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/jpeg',
        isOriginal: true,
        failureReason: 'file-size-exceeded',
        failureMessage: '파일 크기가 10MB를 초과합니다.',
      };

      builder.send(mockReply, result, 'test.jpg');

      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Message',
        '파일 크기가 10MB를 초과합니다.',
      );
    });

    it('failureSuggestion이 있으면 X-Transform-Suggestion 헤더가 추가되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/jpeg',
        isOriginal: true,
        failureReason: 'file-size-exceeded',
        failureSuggestion: '더 작은 파일을 업로드하세요.',
      };

      builder.send(mockReply, result, 'test.jpg');

      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Suggestion',
        '더 작은 파일을 업로드하세요.',
      );
    });

    it('모든 실패 관련 헤더가 함께 추가되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/jpeg',
        isOriginal: true,
        failureReason: 'transform-failed',
        failureMessage: '변환 중 오류가 발생했습니다.',
        failureSuggestion: '다른 형식으로 시도해보세요.',
      };

      builder.send(mockReply, result, 'test.jpg');

      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Original',
        'true',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Transform-Failed',
        'true',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Reason',
        'transform-failed',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Message',
        '변환 중 오류가 발생했습니다.',
      );
      expect(mockReply.header).toHaveBeenCalledWith(
        'X-Transform-Suggestion',
        '다른 형식으로 시도해보세요.',
      );
    });
  });

  describe('Content-Disposition 헤더', () => {
    it('disposition 파라미터가 없으면 inline을 반환해야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/webp',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'default-org/test.jpg');

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      expect(contentDispositionCall[1]).toContain('inline');
      expect(contentDispositionCall[1]).not.toContain('attachment');
    });

    it('disposition="1"이면 attachment를 반환해야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/webp',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'default-org/test.jpg', '1');

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      expect(contentDispositionCall[1]).toContain('attachment');
      expect(contentDispositionCall[1]).toContain('test.webp');
    });

    it('커스텀 파일명을 지정하면 attachment와 해당 파일명을 사용해야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/webp',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'default-org/test.jpg', 'my-photo');

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      expect(contentDispositionCall[1]).toContain('attachment');
      expect(contentDispositionCall[1]).toContain('my-photo.webp');
    });

    it('format 변환 시 확장자가 올바르게 변경되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/avif',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'default-org/test.jpg', 'optimized');

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      expect(contentDispositionCall[1]).toContain('optimized.avif');
      expect(contentDispositionCall[1]).not.toContain('.jpg');
    });

    it('커스텀 파일명에 확장자가 포함되어 있으면 제거하고 원본 확장자를 사용해야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/webp',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'default-org/test.jpg', 'photo.png');

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      expect(contentDispositionCall[1]).toContain('photo.webp');
      expect(contentDispositionCall[1]).not.toContain('.png');
    });

    it('한글 커스텀 파일명이 올바르게 인코딩되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/webp',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'default-org/test.jpg', '내사진');

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      expect(contentDispositionCall[1]).toContain('attachment');
      expect(contentDispositionCall[1]).toContain("filename*=UTF-8''");
      expect(contentDispositionCall[1]).toContain('.webp');
    });

    it('영문 파일명이 올바르게 처리되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/webp',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'default-org/test-image.jpg');

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      expect(contentDispositionCall[1]).toContain('test-image.webp');
    });

    it('한글 파일명이 RFC 5987 형식으로 인코딩되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/avif',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'default-org/테스트이미지.jpg');

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      // ASCII fallback (테스트이미지 = 6글자 = 6개의 언더스코어)
      expect(contentDispositionCall[1]).toContain('filename="______.avif"');
      // UTF-8 encoded
      expect(contentDispositionCall[1]).toContain("filename*=UTF-8''");
      expect(contentDispositionCall[1]).toContain('.avif');
    });

    it('URL 인코딩된 파일명이 올바르게 디코딩되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'application/pdf',
        isOriginal: false,
      };

      builder.send(
        mockReply,
        result,
        'default-org/%ED%85%8C%EC%8A%A4%ED%8A%B8.jpg',
      );

      const contentDispositionCall = mockReply.header.mock.calls.find(
        (call: any[]) => call[0] === 'Content-Disposition',
      );
      expect(contentDispositionCall).toBeDefined();
      expect(contentDispositionCall[1]).toContain('.pdf');
    });
  });

  describe('Content-Type에서 확장자 추출', () => {
    const testCases = [
      { contentType: 'image/jpeg', expectedExt: 'jpg' },
      { contentType: 'image/webp', expectedExt: 'webp' },
      { contentType: 'image/avif', expectedExt: 'avif' },
      { contentType: 'audio/mpeg', expectedExt: 'mp3' },
      { contentType: 'audio/mp4', expectedExt: 'm4a' },
      { contentType: 'video/mp4', expectedExt: 'mp4' },
      { contentType: 'video/webm', expectedExt: 'webm' },
      { contentType: 'application/pdf', expectedExt: 'pdf' },
      { contentType: 'font/woff2', expectedExt: 'woff2' },
      { contentType: 'application/json', expectedExt: 'json' },
    ];

    testCases.forEach(({ contentType, expectedExt }) => {
      it(`${contentType}에서 ${expectedExt} 확장자를 추출해야 함`, () => {
        const result: BaseTransformResult = {
          buffer: Buffer.from('test'),
          contentType,
          isOriginal: false,
        };

        builder.send(mockReply, result, `test.original`);

        const contentDispositionCall = mockReply.header.mock.calls.find(
          (call: any[]) => call[0] === 'Content-Disposition',
        );
        expect(contentDispositionCall[1]).toContain(`.${expectedExt}`);
      });
    });
  });

  describe('Cache-Control 헤더', () => {
    it('원본 및 변환 리소스 모두 1년 캐시가 설정되어야 함', () => {
      const result: BaseTransformResult = {
        buffer: Buffer.from('test'),
        contentType: 'image/webp',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'test.jpg');

      expect(mockReply.header).toHaveBeenCalledWith(
        'Cache-Control',
        'public, max-age=31536000, immutable',
      );
    });
  });

  describe('응답 전송', () => {
    it('Buffer가 올바르게 전송되어야 함', () => {
      const testBuffer = Buffer.from('test data');
      const result: BaseTransformResult = {
        buffer: testBuffer,
        contentType: 'image/png',
        isOriginal: false,
      };

      builder.send(mockReply, result, 'test.png');

      expect(mockReply.send).toHaveBeenCalledWith(testBuffer);
    });
  });
});

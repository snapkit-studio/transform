import { describe, it, expect } from 'vitest';
import {
  resolveContentType,
  getContentTypeFromExtension,
} from '../content-type-resolver.util';

describe('ContentTypeResolver', () => {
  describe('getContentTypeFromExtension', () => {
    it('jpg 확장자로 MIME 타입을 반환해야 함', () => {
      const result = getContentTypeFromExtension('jpg');
      expect(result).toBe('image/jpeg');
    });

    it('png 확장자로 MIME 타입을 반환해야 함', () => {
      const result = getContentTypeFromExtension('png');
      expect(result).toBe('image/png');
    });

    it('mp4 확장자로 MIME 타입을 반환해야 함', () => {
      const result = getContentTypeFromExtension('mp4');
      expect(result).toBe('video/mp4');
    });

    it('알 수 없는 확장자는 null을 반환해야 함', () => {
      const result = getContentTypeFromExtension('unknown');
      expect(result).toBeNull();
    });
  });

  describe('resolveContentType - 1순위: 확장자', () => {
    it('확장자가 있으면 확장자로 타입을 결정해야 함', async () => {
      const result = await resolveContentType({
        filePath: 'path/to/image.jpg',
      });

      expect(result.contentType).toBe('image/jpeg');
      expect(result.method).toBe('extension');
      expect(result.detectedExtension).toBe('jpg');
    });

    it('확장자가 있고 S3 metadata도 있으면 확장자를 우선해야 함', async () => {
      const result = await resolveContentType({
        filePath: 'path/to/image.png',
        s3ContentType: 'image/jpeg',
      });

      expect(result.contentType).toBe('image/png');
      expect(result.method).toBe('extension');
    });
  });

  describe('resolveContentType - 2순위: S3 metadata', () => {
    it('확장자가 없고 S3 metadata가 있으면 metadata로 결정해야 함', async () => {
      const result = await resolveContentType({
        filePath: 'path/to/file',
        s3ContentType: 'video/mp4',
      });

      expect(result.contentType).toBe('video/mp4');
      expect(result.method).toBe('metadata');
    });

    it('확장자를 알 수 없고 S3 metadata가 있으면 metadata로 결정해야 함', async () => {
      const result = await resolveContentType({
        filePath: 'path/to/file.unknown',
        s3ContentType: 'application/pdf',
      });

      expect(result.contentType).toBe('application/pdf');
      expect(result.method).toBe('metadata');
    });
  });

  describe('resolveContentType - 3순위: magic number', () => {
    it('확장자도 없고 metadata도 없으면 Buffer로 타입을 감지해야 함', async () => {
      // JPEG magic number: FF D8 FF
      const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

      const result = await resolveContentType({
        filePath: 'path/to/file',
        fileBuffer: jpegBuffer,
      });

      expect(result.contentType).toBe('image/jpeg');
      expect(result.method).toBe('magic-number');
      expect(result.detectedExtension).toBe('jpg');
    });

    it('PNG magic number를 감지해야 함', async () => {
      // PNG magic number와 최소한의 헤더 정보
      // file-type 라이브러리는 최소 크기의 Buffer가 필요함
      const pngBuffer = Buffer.from([
        0x89,
        0x50,
        0x4e,
        0x47,
        0x0d,
        0x0a,
        0x1a,
        0x0a, // PNG signature
        0x00,
        0x00,
        0x00,
        0x0d, // IHDR chunk length
        0x49,
        0x48,
        0x44,
        0x52, // IHDR chunk type
        ...new Array(13).fill(0), // IHDR data (width, height, etc.)
        0x00,
        0x00,
        0x00,
        0x00, // CRC
      ]);

      const result = await resolveContentType({
        fileBuffer: pngBuffer,
      });

      expect(result.contentType).toBe('image/png');
      expect(result.method).toBe('magic-number');
      expect(result.detectedExtension).toBe('png');
    });
  });

  describe('resolveContentType - Fallback', () => {
    it('모든 방법이 실패하면 fallback을 반환해야 함', async () => {
      const result = await resolveContentType({
        filePath: 'path/to/file',
      });

      expect(result.contentType).toBe('application/octet-stream');
      expect(result.method).toBe('fallback');
    });

    it('확장자 없고 metadata도 없고 Buffer도 인식 불가능하면 fallback을 반환해야 함', async () => {
      const unknownBuffer = Buffer.from('some random text content');

      const result = await resolveContentType({
        fileBuffer: unknownBuffer,
      });

      expect(result.contentType).toBe('application/octet-stream');
      expect(result.method).toBe('fallback');
    });
  });

  describe('resolveContentType - 우선순위 테스트', () => {
    it('확장자 > S3 metadata > magic number 순서를 따라야 함', async () => {
      // JPEG magic number를 가진 Buffer
      const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

      // 확장자(png)와 metadata(video/mp4)와 buffer(image/jpeg)가 모두 다름
      const result = await resolveContentType({
        filePath: 'path/to/image.png',
        s3ContentType: 'video/mp4',
        fileBuffer: jpegBuffer,
      });

      // 1순위인 확장자(png)가 선택되어야 함
      expect(result.contentType).toBe('image/png');
      expect(result.method).toBe('extension');
    });
  });
});

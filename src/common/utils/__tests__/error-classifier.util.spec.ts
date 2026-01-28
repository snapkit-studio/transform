import { describe, it, expect } from 'vitest';
import {
  classifySharpError,
  isErrorType,
  isWebPSizeError,
  isMemoryError,
} from '../error-classifier.util';

describe('classifySharpError', () => {
  describe('출력 포맷 크기 제한 초과 에러 (실제 Sharp 메시지)', () => {
    it('WebP 포맷 크기 초과 에러를 분류해야 함 (사용자 보고 실제 케이스)', () => {
      // Given - 실제 Sharp 에러 메시지
      const error = new Error(
        'Processed image is too large for the WebP format',
      );

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('image-too-large-for-format');
      expect(result.message).toBe(
        'Processed image is too large for the WebP format',
      );
      expect(result.suggestion).toContain('PNG or JPEG');
    });

    it('AVIF 포맷 크기 초과 에러를 분류해야 함', () => {
      // Given
      const error = new Error(
        'Processed image is too large for the AVIF format',
      );

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('image-too-large-for-format');
      expect(result.suggestion).toContain('PNG or JPEG');
    });
  });

  describe('입력 픽셀 제한 초과 에러 (실제 Sharp 메시지)', () => {
    it('입력 이미지 픽셀 제한 초과를 감지해야 함', () => {
      // Given - sharp-error-reproduction.spec.ts에서 재현한 실제 메시지
      const error = new Error('Input image exceeds pixel limit');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('image-too-large-for-format');
      expect(result.message).toContain('268,435,456 pixels');
      expect(result.suggestion).toContain('Reduce image dimensions');
    });
  });

  describe('손상된 이미지 에러 (실제 Sharp 메시지)', () => {
    it('손상된 JPEG 헤더 에러를 분류해야 함', () => {
      // Given - sharp-error-reproduction.spec.ts에서 재현한 실제 메시지
      const error = new Error(
        'Input buffer has corrupt header: VipsJpeg: premature end of JPEG image',
      );

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('corrupted-image');
      expect(result.message).toContain('corrupted or incomplete');
      expect(result.suggestion).toContain('file integrity');
    });

    it('손상된 PNG 헤더 에러를 분류해야 함', () => {
      // Given - sharp-error-reproduction.spec.ts에서 재현한 실제 메시지
      const error = new Error(
        'Input buffer has corrupt header: pngload_buffer: end of stream',
      );

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('corrupted-image');
      expect(result.message).toContain('corrupted or incomplete');
    });

    it('일반적인 corrupt 메시지도 감지해야 함', () => {
      // Given
      const error = new Error('Image file is corrupt');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('corrupted-image');
    });
  });

  describe('메모리 부족 에러 (예상 메시지)', () => {
    it('ENOMEM 에러를 분류해야 함', () => {
      // Given
      const error = new Error('ENOMEM: Cannot allocate memory');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('memory-limit-exceeded');
      expect(result.message).toContain('Insufficient memory');
      expect(result.suggestion).toContain('reducing image size');
    });

    it('vips out of memory 에러를 분류해야 함', () => {
      // Given
      const error = new Error('vips__malloc: out of memory');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('memory-limit-exceeded');
    });
  });

  describe('지원하지 않는 포맷 에러 (실제 Sharp 메시지)', () => {
    it('unsupported format 에러를 분류해야 함', () => {
      // Given - sharp-error-reproduction.spec.ts에서 재현한 실제 메시지
      const error = new Error('Input buffer contains unsupported image format');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('unsupported-format');
      expect(result.message).toContain('Unsupported or invalid');
      expect(result.suggestion).toContain('JPEG, PNG, WebP');
    });
  });

  describe('잘못된 파라미터 에러 (실제 Sharp 메시지)', () => {
    it('음수 width 파라미터 에러를 분류해야 함', () => {
      // Given - sharp-error-reproduction.spec.ts에서 재현한 실제 메시지
      const error = new Error(
        'Expected positive integer for width but received -100 of type number',
      );

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('invalid-parameters');
      expect(result.message).toBe(error.message);
      expect(result.suggestion).toContain('valid ranges');
    });

    it('범위 초과 quality 파라미터 에러를 분류해야 함', () => {
      // Given - sharp-error-reproduction.spec.ts에서 재현한 실제 메시지
      const error = new Error(
        'Expected integer between 1 and 100 for quality but received 101 of type number',
      );

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('invalid-parameters');
      expect(result.message).toBe(error.message);
    });

    it('잘못된 extract 영역 에러를 분류해야 함', () => {
      // Given - sharp-error-reproduction.spec.ts에서 재현한 실제 메시지
      const error = new Error('extract_area: bad extract area');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('invalid-parameters');
      expect(result.message).toContain('Extract area exceeds');
      expect(result.suggestion).toContain('image dimensions');
    });
  });

  describe('포맷 변환 실패 에러 (일반)', () => {
    it('conversion failed 에러를 분류해야 함', () => {
      // Given
      const error = new Error('Format conversion failed');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('format-conversion-failed');
      expect(result.message).toContain('conversion failed');
      expect(result.suggestion).toContain('different output format');
    });
  });

  describe('알 수 없는 에러 (fallback)', () => {
    it('매칭되지 않는 에러는 transform-failed로 분류해야 함', () => {
      // Given
      const error = new Error('Some random error message');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.reason).toBe('transform-failed');
      expect(result.message).toContain('unexpected error');
      expect(result.suggestion).toContain('try again');
    });

    it('technicalDetails에 스택 트레이스를 포함해야 함', () => {
      // Given
      const error = new Error('Test error');

      // When
      const result = classifySharpError(error);

      // Then
      expect(result.technicalDetails).toBeDefined();
      expect(result.technicalDetails).toContain('Error: Test error');
    });
  });
});

describe('isErrorType', () => {
  it('특정 에러 타입을 정확히 확인해야 함', () => {
    // Given - 실제 Sharp 메시지 사용
    const webpError = new Error(
      'Processed image is too large for the WebP format',
    );
    const memoryError = new Error('ENOMEM: Cannot allocate memory');

    // When & Then
    expect(isErrorType(webpError, 'image-too-large-for-format')).toBe(true);
    expect(isErrorType(webpError, 'memory-limit-exceeded')).toBe(false);
    expect(isErrorType(memoryError, 'memory-limit-exceeded')).toBe(true);
  });
});

describe('isWebPSizeError', () => {
  it('WebP 크기 제한 에러를 감지해야 함', () => {
    // Given - 실제 Sharp 메시지
    const webpError = new Error(
      'Processed image is too large for the WebP format',
    );
    const otherError = new Error('ENOMEM: Cannot allocate memory');

    // When & Then
    expect(isWebPSizeError(webpError)).toBe(true);
    expect(isWebPSizeError(otherError)).toBe(false);
  });
});

describe('isMemoryError', () => {
  it('메모리 부족 에러를 감지해야 함', () => {
    // Given - 실제 Sharp 메시지
    const memoryError = new Error('ENOMEM: Cannot allocate memory');
    const otherError = new Error(
      'Expected positive integer for width but received -100 of type number',
    );

    // When & Then
    expect(isMemoryError(memoryError)).toBe(true);
    expect(isMemoryError(otherError)).toBe(false);
  });
});

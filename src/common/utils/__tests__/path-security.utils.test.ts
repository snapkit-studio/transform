import { describe, it, expect } from 'vitest';
import {
  hasPathTraversal,
  hasDangerousCharacters,
  isValidOrganizationId,
  isValidPathLength,
  isValidPathDepth,
  normalizePath,
  extractOrganizationId,
  validateCdnPath,
} from '../path-security.utils';
import { BadRequestException } from '@nestjs/common';

describe('경로 보안 유틸리티', () => {
  describe('hasPathTraversal', () => {
    it('경로 순회 공격 패턴을 탐지해야 함', () => {
      expect(hasPathTraversal('../etc/passwd')).toBe(true);
      expect(hasPathTraversal('..\\windows\\system32')).toBe(true);
      expect(hasPathTraversal('./config')).toBe(true);
      expect(hasPathTraversal('%2e%2e/etc')).toBe(true);
      expect(hasPathTraversal('%2f%2e%2e')).toBe(true);
      expect(hasPathTraversal('test\0.txt')).toBe(true);
    });

    it('정상 경로는 통과해야 함', () => {
      expect(hasPathTraversal('org/project/image.jpg')).toBe(false);
      expect(hasPathTraversal('my-org/folder/file.png')).toBe(false);
    });
  });

  describe('hasDangerousCharacters', () => {
    it('XSS 공격 패턴을 탐지해야 함', () => {
      expect(hasDangerousCharacters('<script>alert(1)</script>')).toBe(true);
      expect(hasDangerousCharacters('<iframe src="evil.com">')).toBe(true);
      expect(hasDangerousCharacters('javascript:alert(1)')).toBe(true);
      expect(hasDangerousCharacters('onclick=alert(1)')).toBe(true);
    });

    it('정상 경로는 통과해야 함', () => {
      expect(hasDangerousCharacters('org/project/image.jpg')).toBe(false);
      expect(hasDangerousCharacters('my-org_123/file-name.png')).toBe(false);
    });
  });

  describe('isValidOrganizationId', () => {
    it('유효한 organization ID는 true를 반환해야 함', () => {
      expect(isValidOrganizationId('default')).toBe(true);
      expect(isValidOrganizationId('my-org')).toBe(true);
      expect(isValidOrganizationId('org_123')).toBe(true);
      expect(isValidOrganizationId('My-Organization-2024')).toBe(true);
    });

    it('잘못된 organization ID는 false를 반환해야 함', () => {
      expect(isValidOrganizationId('')).toBe(false);
      expect(isValidOrganizationId('ab')).toBe(false); // 너무 짧음
      expect(isValidOrganizationId('a'.repeat(64))).toBe(false); // 너무 김
      expect(isValidOrganizationId('org name')).toBe(false); // 공백
      expect(isValidOrganizationId('org/name')).toBe(false); // 슬래시
      expect(isValidOrganizationId('org@name')).toBe(false); // 특수 문자
    });
  });

  describe('isValidPathLength', () => {
    it('1024자 이하는 true를 반환해야 함', () => {
      expect(isValidPathLength('org/project/file.jpg')).toBe(true);
      expect(isValidPathLength('a'.repeat(1024))).toBe(true);
    });

    it('1024자 초과는 false를 반환해야 함', () => {
      expect(isValidPathLength('a'.repeat(1025))).toBe(false);
    });
  });

  describe('isValidPathDepth', () => {
    it('10단계 이하는 true를 반환해야 함', () => {
      expect(isValidPathDepth('a/b/c/d/e/f/g/h/i/j')).toBe(true);
      expect(isValidPathDepth('org/project/folder/file.jpg')).toBe(true);
    });

    it('10단계 초과는 false를 반환해야 함', () => {
      expect(isValidPathDepth('a/b/c/d/e/f/g/h/i/j/k')).toBe(false);
    });
  });

  describe('normalizePath', () => {
    it('연속된 슬래시를 제거해야 함', () => {
      expect(normalizePath('org//project///file.jpg')).toBe(
        'org/project/file.jpg',
      );
    });

    it('앞뒤 슬래시를 제거해야 함', () => {
      expect(normalizePath('/org/project/file.jpg/')).toBe(
        'org/project/file.jpg',
      );
    });

    it('빈 세그먼트를 제거해야 함', () => {
      expect(normalizePath('org//project/file.jpg')).toBe(
        'org/project/file.jpg',
      );
    });
  });

  describe('extractOrganizationId', () => {
    it('CDN 경로에서 organization ID를 추출해야 함', () => {
      expect(extractOrganizationId('/cdn/v1/default/project/file.jpg')).toBe(
        'default',
      );
      expect(extractOrganizationId('cdn/v1/my-org/folder/image.png')).toBe(
        'my-org',
      );
    });

    it('잘못된 경로는 null을 반환해야 함', () => {
      expect(extractOrganizationId('/api/users')).toBe(null);
      expect(extractOrganizationId('/cdn/v2/org')).toBe(null);
      expect(extractOrganizationId('/cdn/v1/')).toBe(null);
    });
  });

  describe('validateCdnPath', () => {
    it('유효한 경로는 예외를 던지지 않아야 함', () => {
      expect(() =>
        validateCdnPath('/cdn/v1/default/project/image.jpg'),
      ).not.toThrow();
      expect(() =>
        validateCdnPath('/cdn/v1/my-org/folder/subfolder/file.png'),
      ).not.toThrow();
    });

    it('경로가 너무 길면 PATH_TOO_LONG 예외를 던져야 함', () => {
      const longPath = `/cdn/v1/org/${'a'.repeat(1020)}.jpg`;
      try {
        validateCdnPath(longPath);
        expect.fail('예외가 발생해야 함');
      } catch (error: any) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.response.code).toBe('PATH_TOO_LONG');
      }
    });

    it('경로가 너무 깊으면 PATH_TOO_DEEP 예외를 던져야 함', () => {
      const deepPath = '/cdn/v1/' + 'a/'.repeat(12) + 'file.jpg';
      try {
        validateCdnPath(deepPath);
        expect.fail('예외가 발생해야 함');
      } catch (error: any) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.response.code).toBe('PATH_TOO_DEEP');
      }
    });

    it('경로 순회 공격이 탐지되면 PATH_TRAVERSAL 예외를 던져야 함', () => {
      try {
        validateCdnPath('/cdn/v1/org/../etc/passwd');
        expect.fail('예외가 발생해야 함');
      } catch (error: any) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.response.code).toBe('PATH_TRAVERSAL');
      }
    });

    it('위험한 문자가 탐지되면 DANGEROUS_CHARACTERS 예외를 던져야 함', () => {
      try {
        validateCdnPath('/cdn/v1/org/<script>alert(1)</script>');
        expect.fail('예외가 발생해야 함');
      } catch (error: any) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.response.code).toBe('DANGEROUS_CHARACTERS');
      }
    });

    it('잘못된 organization ID 형식이면 INVALID_ORGANIZATION_ID 예외를 던져야 함', () => {
      try {
        // 공백 없이 잘못된 형식 (너무 짧음)
        validateCdnPath('/cdn/v1/ab/project/file.jpg');
        expect.fail('예외가 발생해야 함');
      } catch (error: any) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.response.code).toBe('INVALID_ORGANIZATION_ID');
      }
    });
  });
});

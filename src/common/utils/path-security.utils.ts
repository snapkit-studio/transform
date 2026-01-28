import { BadRequestException } from '@nestjs/common';

/**
 * 경로 보안 유틸리티
 *
 * CDN 요청의 경로를 검증하여 보안 위협을 방어합니다.
 */

/**
 * 경로 순회 공격 패턴 (Path Traversal)
 */
const PATH_TRAVERSAL_PATTERNS = [
  /\.\./g, // ..
  /\.\\/g, // .\
  /\.\//g, // ./
  /%2e%2e/gi, // URL 인코딩된 ..
  /%2f/gi, // URL 인코딩된 /
  /%5c/gi, // URL 인코딩된 \
  /\0/g, // NULL byte
  /\s/g, // 공백 문자 (URL에서 허용되지 않음)
];

/**
 * 위험한 특수 문자 패턴
 */
const DANGEROUS_CHAR_PATTERNS = [
  /<script/gi, // XSS 공격
  /<iframe/gi, // XSS 공격
  /javascript:/gi, // XSS 공격
  /on\w+=/gi, // 이벤트 핸들러
];

/**
 * Organization ID 형식 검증 (알파벳, 숫자, 하이픈, 언더스코어만 허용)
 */
const ORGANIZATION_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

/**
 * 최대 경로 길이 (DoS 방어)
 */
const MAX_PATH_LENGTH = 1024;

/**
 * 최대 경로 깊이 (과도한 중첩 방어)
 */
const MAX_PATH_DEPTH = 10;

/**
 * 경로 순회 공격 탐지
 *
 * @param path 검증할 경로
 * @returns 경로 순회 공격이 탐지되면 true
 */
export function hasPathTraversal(path: string): boolean {
  return PATH_TRAVERSAL_PATTERNS.some((pattern) => pattern.test(path));
}

/**
 * 위험한 특수 문자 탐지
 *
 * @param path 검증할 경로
 * @returns 위험한 문자가 탐지되면 true
 */
export function hasDangerousCharacters(path: string): boolean {
  return DANGEROUS_CHAR_PATTERNS.some((pattern) => pattern.test(path));
}

/**
 * Organization ID 형식 검증
 *
 * @param organizationId 검증할 organization ID
 * @returns 유효한 형식이면 true
 */
export function isValidOrganizationId(organizationId: string): boolean {
  if (!organizationId || organizationId.length === 0) {
    return false;
  }

  // 길이 제한 (3~63자)
  if (organizationId.length < 3 || organizationId.length > 63) {
    return false;
  }

  // 형식 검증
  return ORGANIZATION_ID_PATTERN.test(organizationId);
}

/**
 * 경로 길이 검증
 *
 * @param path 검증할 경로
 * @returns 길이가 제한 내면 true
 */
export function isValidPathLength(path: string): boolean {
  return path.length <= MAX_PATH_LENGTH;
}

/**
 * 경로 깊이 검증
 *
 * @param path 검증할 경로
 * @returns 깊이가 제한 내면 true
 */
export function isValidPathDepth(path: string): boolean {
  const depth = path.split('/').filter((segment) => segment.length > 0).length;
  return depth <= MAX_PATH_DEPTH;
}

/**
 * 경로 정규화 (보안 강화)
 *
 * - 연속된 슬래시 제거
 * - 앞뒤 슬래시 제거
 * - 빈 세그먼트 제거
 *
 * @param path 정규화할 경로
 * @returns 정규화된 경로
 */
export function normalizePath(path: string): string {
  return path
    .split('/')
    .filter((segment) => segment.length > 0)
    .join('/');
}

/**
 * 경로에서 organization ID 추출
 *
 * /cdn/v1/org-id/path/to/file.ext → org-id
 *
 * @param path 경로
 * @returns organization ID 또는 null
 */
export function extractOrganizationId(path: string): string | null {
  const segments = path.split('/').filter((s) => s.length > 0);

  // /cdn/v1/{organizationId}/... 형태
  if (segments.length >= 3 && segments[0] === 'cdn' && segments[1] === 'v1') {
    return segments[2];
  }

  return null;
}

/**
 * CDN 경로 보안 검증 (통합)
 *
 * 모든 보안 검증을 수행하고 문제가 있으면 예외를 던집니다.
 *
 * @param path 검증할 경로
 * @throws BadRequestException 보안 검증 실패 시
 */
export function validateCdnPath(path: string): void {
  // 1. 경로 길이 검증
  if (!isValidPathLength(path)) {
    throw new BadRequestException({
      statusCode: 400,
      message: `Path is too long. Maximum allowed length is ${MAX_PATH_LENGTH} characters.`,
      error: 'Bad Request',
      code: 'PATH_TOO_LONG',
    });
  }

  // 2. 경로 깊이 검증
  if (!isValidPathDepth(path)) {
    throw new BadRequestException({
      statusCode: 400,
      message: `Path depth exceeds maximum allowed depth of ${MAX_PATH_DEPTH}.`,
      error: 'Bad Request',
      code: 'PATH_TOO_DEEP',
    });
  }

  // 3. 경로 순회 공격 탐지
  if (hasPathTraversal(path)) {
    throw new BadRequestException({
      statusCode: 400,
      message: 'Path traversal detected. Invalid path.',
      error: 'Bad Request',
      code: 'PATH_TRAVERSAL',
    });
  }

  // 4. 위험한 특수 문자 탐지
  if (hasDangerousCharacters(path)) {
    throw new BadRequestException({
      statusCode: 400,
      message: 'Dangerous characters detected in path.',
      error: 'Bad Request',
      code: 'DANGEROUS_CHARACTERS',
    });
  }

  // 5. Organization ID 형식 검증
  const organizationId = extractOrganizationId(path);
  if (organizationId && !isValidOrganizationId(organizationId)) {
    throw new BadRequestException({
      statusCode: 400,
      message: `Invalid organization ID format. Organization ID must be 3-63 characters and contain only letters, numbers, hyphens, and underscores.`,
      error: 'Bad Request',
      code: 'INVALID_ORGANIZATION_ID',
      details: {
        organizationId,
      },
    });
  }
}

/**
 * Content-Disposition 유틸리티 함수
 * RFC 5987/6266 표준에 따라 Content-Disposition 헤더를 생성하고 처리
 */

/**
 * Content-Type에서 파일 확장자 추출
 *
 * @param contentType - MIME 타입 (예: "image/avif", "audio/mpeg", "video/mp4")
 * @returns 파일 확장자 (예: "avif", "mp3", "mp4")
 *
 * @example
 * ```typescript
 * getExtensionFromContentType("image/avif") // "avif"
 * getExtensionFromContentType("audio/mpeg") // "mp3"
 * getExtensionFromContentType("video/mp4") // "mp4"
 * ```
 */
export function getExtensionFromContentType(contentType: string): string {
  // MIME 타입별 확장자 매핑
  const mimeToExtensionMap: Record<string, string> = {
    // Images
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',

    // Audio
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/ogg': 'ogg',
    'audio/wav': 'wav',
    'audio/webm': 'webm',
    'audio/flac': 'flac',

    // Video
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/ogg': 'ogv',
    'video/quicktime': 'mov',

    // Documents
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      'docx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.ms-powerpoint': 'ppt',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation':
      'pptx',

    // Fonts
    'font/woff': 'woff',
    'font/woff2': 'woff2',
    'font/ttf': 'ttf',
    'font/otf': 'otf',
    'application/font-woff': 'woff',
    'application/font-woff2': 'woff2',
    'application/x-font-ttf': 'ttf',
    'application/x-font-otf': 'otf',

    // Other formats
    'application/json': 'json',
    'text/markdown': 'md',
    'text/plain': 'txt',
    'text/csv': 'csv',
    'text/html': 'html',
  };

  // 명시적 매핑이 있는 경우 사용
  if (mimeToExtensionMap[contentType]) {
    return mimeToExtensionMap[contentType];
  }

  // 패턴 매칭으로 확장자 추출 (예: "image/avif" -> "avif")
  const match = contentType.match(/^[^/]+\/(.+)$/);
  if (match) {
    // 특수 문자 제거 (예: "svg+xml" -> "svg")
    // eslint-disable-next-line no-useless-escape
    return match[1].replace(/[+\-].+$/, '');
  }

  // 기본값
  return 'bin';
}

/**
 * resourceKey에서 파일명을 추출하고 새 확장자로 변경
 *
 * @param resourceKey - S3 키 또는 URL
 * @param newExtension - 새 파일 확장자
 * @returns 변경된 파일명
 *
 * @example
 * ```typescript
 * extractFilenameFromKey("https://cdn.../frip-test.jpeg", "avif")
 * // "frip-test.avif"
 *
 * extractFilenameFromKey("example-org/project/test.jpg", "webp")
 * // "test.webp"
 *
 * extractFilenameFromKey("example-org/테스트.mp4", "webm")
 * // "테스트.webm"
 * ```
 */
export function extractFilenameFromKey(
  resourceKey: string,
  newExtension: string,
): string {
  // URL 디코딩 (인코딩된 파일명 처리)
  const decodedKey = decodeURIComponent(resourceKey);

  // 경로에서 마지막 세그먼트 추출
  const urlParts = decodedKey.split('/');
  const filenameWithExt = urlParts[urlParts.length - 1];

  // 쿼리 파라미터 제거
  const filename = filenameWithExt.split('?')[0];

  // 기존 확장자 제거
  const nameWithoutExt = filename.replace(/\.[^.]+$/, '');

  // 새 확장자 적용
  return `${nameWithoutExt}.${newExtension}`;
}

/**
 * RFC 5987 표준에 따라 파일명을 인코딩
 *
 * 비-ASCII 문자(한글, 일본어 등)를 안전하게 처리
 *
 * @param str - 인코딩할 문자열
 * @returns RFC 5987 인코딩된 문자열
 */
function encodeRFC5987ValueChars(str: string): string {
  return (
    encodeURIComponent(str)
      // RFC 5987에서 허용하는 문자는 디코딩
      .replace(
        /['()*]/g,
        (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
      )
      // UTF-8 인코딩 유지
      .replace(/%(?:7C|60|5E)/g, (str) =>
        String.fromCharCode(parseInt(str.substring(1), 16)),
      )
  );
}

/**
 * Disposition 타입 결정 (inline 또는 attachment)
 *
 * @param dispositionParam - disposition 파라미터 값
 * @returns 'inline' 또는 'attachment'
 */
function getDispositionType(
  dispositionParam?: string,
): 'inline' | 'attachment' {
  return dispositionParam ? 'attachment' : 'inline';
}

/**
 * 최종 파일명 결정 (원본 또는 커스텀)
 *
 * @param originalFilename - 원본 파일명 (확장자 포함)
 * @param dispositionParam - disposition 파라미터 값
 * @returns 최종 파일명
 *
 * @example
 * ```typescript
 * resolveFilename("test.jpg", undefined) // "test.jpg"
 * resolveFilename("test.jpg", "1") // "test.jpg"
 * resolveFilename("test.jpg", "my-photo") // "my-photo.jpg"
 * resolveFilename("test.webp", "photo.png") // "photo.webp" (확장자는 원본 기준)
 * ```
 */
function resolveFilename(
  originalFilename: string,
  dispositionParam?: string,
): string {
  // disposition 파라미터가 없거나 '1'이면 원본 파일명 사용
  if (!dispositionParam || dispositionParam === '1') {
    return originalFilename;
  }

  // 커스텀 파일명 사용
  // 원본 확장자 추출
  const extension = originalFilename.split('.').pop() || 'bin';

  // 커스텀 파일명에서 확장자 제거 (있다면)
  const nameWithoutExt = dispositionParam.replace(/\.[^.]+$/, '');

  // 커스텀 이름 + 원본 확장자
  return `${nameWithoutExt}.${extension}`;
}

/**
 * Content-Disposition 헤더 값 생성 (RFC 5987/6266 준수)
 *
 * ASCII 안전한 fallback + UTF-8 인코딩된 실제 파일명 제공
 *
 * @param filename - 원본 파일명
 * @param dispositionParam - disposition 파라미터 (dl 파라미터 값)
 * @returns Content-Disposition 헤더 값
 *
 * @example
 * ```typescript
 * buildContentDisposition("테스트.avif")
 * // "inline; filename=\"_.avif\"; filename*=UTF-8''%ED%85%8C%EC%8A%A4%ED%8A%B8.avif"
 *
 * buildContentDisposition("테스트.avif", "1")
 * // "attachment; filename=\"_.avif\"; filename*=UTF-8''%ED%85%8C%EC%8A%A4%ED%8A%B8.avif"
 *
 * buildContentDisposition("테스트.avif", "my-photo")
 * // "attachment; filename=\"my-photo.avif\"; filename*=UTF-8''my-photo.avif"
 * ```
 */
export function buildContentDisposition(
  filename: string,
  dispositionParam?: string,
): string {
  // inline 또는 attachment 결정
  const type = getDispositionType(dispositionParam);

  // 최종 파일명 결정 (원본 또는 커스텀)
  const finalFilename = resolveFilename(filename, dispositionParam);

  // ASCII 안전한 fallback 생성 (비-ASCII 문자를 '_'로 대체)
  // 알파벳, 숫자, 일반적인 파일명 문자만 허용
  const asciiFilename = finalFilename.replace(/[^a-zA-Z0-9._\-() ]/g, '_');

  // UTF-8 인코딩된 파일명 (RFC 5987)
  const encodedFilename = encodeRFC5987ValueChars(finalFilename);

  // 두 가지 형식 모두 제공 (구형/최신 브라우저 호환)
  return `${type}; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`;
}

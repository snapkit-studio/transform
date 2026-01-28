import { fileTypeFromBuffer } from 'file-type';
import {
  getExtensionFromPath,
  getMimeType,
  getResourceTypeFromExtension,
} from '@/common/types/cdn.types';

/**
 * Content-Type 결정 전략
 *
 * 우선순위:
 * 1. 파일 확장자 (가장 빠르고 효율적)
 * 2. S3 Content-Type metadata
 * 3. file-type 라이브러리로 magic number 분석
 *
 * @description
 * 확장자 없는 파일도 처리할 수 있도록 3단계 fallback 전략을 사용합니다.
 */

export interface ContentTypeResolutionResult {
  /** 최종 결정된 MIME 타입 */
  contentType: string;
  /** 어떤 방법으로 결정되었는지 */
  method: 'extension' | 'metadata' | 'magic-number' | 'fallback';
  /** 감지된 파일 확장자 (있는 경우) */
  detectedExtension?: string;
}

/**
 * Content-Type을 결정하는 통합 유틸리티
 *
 * @param options - 결정에 필요한 정보
 * @returns Content-Type 결정 결과
 *
 * @example
 * ```typescript
 * // 1순위: 확장자로 결정
 * const result1 = await resolveContentType({
 *   filePath: 'path/to/image.jpg'
 * });
 * // { contentType: 'image/jpeg', method: 'extension' }
 *
 * // 2순위: S3 metadata로 결정
 * const result2 = await resolveContentType({
 *   filePath: 'path/to/file',
 *   s3ContentType: 'video/mp4'
 * });
 * // { contentType: 'video/mp4', method: 'metadata' }
 *
 * // 3순위: magic number로 결정
 * const result3 = await resolveContentType({
 *   filePath: 'path/to/unknown-file',
 *   fileBuffer: buffer
 * });
 * // { contentType: 'image/png', method: 'magic-number', detectedExtension: 'png' }
 * ```
 */
export async function resolveContentType(options: {
  /** 파일 경로 (확장자 추출용) */
  filePath?: string;
  /** S3에서 가져온 Content-Type metadata */
  s3ContentType?: string;
  /** 파일 내용 Buffer (magic number 분석용) */
  fileBuffer?: Buffer;
}): Promise<ContentTypeResolutionResult> {
  const { filePath, s3ContentType, fileBuffer } = options;

  // 1순위: 확장자로 결정
  if (filePath) {
    const extension = getExtensionFromPath(filePath);
    if (extension) {
      const resourceType = getResourceTypeFromExtension(extension);
      if (resourceType) {
        const mimeType = getMimeType(resourceType, extension);
        if (mimeType !== 'application/octet-stream') {
          return {
            contentType: mimeType,
            method: 'extension',
            detectedExtension: extension,
          };
        }
      }
    }
  }

  // 2순위: S3 metadata로 결정
  if (s3ContentType && s3ContentType !== 'application/octet-stream') {
    return {
      contentType: s3ContentType,
      method: 'metadata',
    };
  }

  // 3순위: file-type 라이브러리로 magic number 분석
  if (fileBuffer) {
    try {
      const fileTypeResult = await fileTypeFromBuffer(fileBuffer);
      if (fileTypeResult) {
        return {
          contentType: fileTypeResult.mime,
          method: 'magic-number',
          detectedExtension: fileTypeResult.ext,
        };
      }
    } catch (error) {
      // file-type 분석 실패 시 무시하고 다음 단계로
      console.warn('file-type analysis failed:', error);
    }
  }

  // Fallback: 기본값
  return {
    contentType: 'application/octet-stream',
    method: 'fallback',
  };
}

/**
 * 확장자에서 직접 MIME 타입을 조회 (빠른 경로)
 *
 * @param extension - 파일 확장자
 * @returns MIME 타입 또는 null
 */
export function getContentTypeFromExtension(extension: string): string | null {
  const resourceType = getResourceTypeFromExtension(extension);
  if (!resourceType) {
    return null;
  }

  const mimeType = getMimeType(resourceType, extension);
  return mimeType !== 'application/octet-stream' ? mimeType : null;
}

/**
 * Magic number로 감지된 확장자에서 resourceType을 추론
 *
 * @param detectedExtension - file-type으로 감지된 확장자
 * @returns 리소스 타입 또는 null
 */
export function getResourceTypeFromDetectedExtension(
  detectedExtension: string,
): string | null {
  const resourceType = getResourceTypeFromExtension(detectedExtension);
  return resourceType || null;
}

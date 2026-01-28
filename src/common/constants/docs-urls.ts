/**
 * Transform 파라미터 문서 URL 생성 유틸리티
 *
 * 에러 메시지에 포함되는 문서 링크를 생성합니다.
 */

const BASE_DOCS_URL = 'https://docs.example.com/transform';

/**
 * 리소스 타입별 파라미터 문서 URL 생성
 *
 * @param resourceType - 리소스 타입 (image, video, audio 등)
 * @param parameter - 파라미터 이름
 * @returns 문서 URL
 */
export function getTransformDocsUrl(
  resourceType: string,
  parameter: string,
): string {
  return `${BASE_DOCS_URL}/${resourceType}/${parameter}`;
}

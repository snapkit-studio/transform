/**
 * 스토리지 타입과 파일 경로를 기반으로 S3 키를 생성합니다.
 *
 * CloudFront origin path 구조:
 * - default: /cdn/v1/default → filePath에 organizationId가 포함됨
 * - user-s3: /cdn/v1/user-s3/{organizationId} → filePath에 organizationId가 포함됨 (제거 필요)
 *
 * @param storageType - 스토리지 타입 ('default' | 'user-s3')
 * @param filePath - 파일 경로 (예: 'org-123/images/photo.jpg' 또는 'images/photo.jpg')
 * @returns S3 객체 키
 *
 * @example
 * // default 스토리지 (organizationId 포함된 filePath)
 * buildS3Key('default', 'c7634062.../landing-page/fox.jpg')
 * // => 'default-c7634062.../landing-page/fox.jpg'
 *
 * @example
 * // user-s3 스토리지 (organizationId 제거 필요)
 * buildS3Key('user-s3', 'org-456/landing-page/fox.jpg')
 * // => 'landing-page/fox.jpg'
 */
export function buildS3Key(storageType: string, filePath: string): string {
  // default 스토리지: 공용 버킷이므로 'default-' prefix 추가
  // CloudFront origin path: /cdn/v1/default → filePath에 이미 organizationId 포함
  if (storageType === 'default') {
    return `default-${filePath}`;
  }

  // user-s3 스토리지: 고객 전용 버킷
  // CloudFront origin path: /cdn/v1/user-s3/{organizationId}
  // filePath 형식: "org-456/landing-page/fox.jpg" → "landing-page/fox.jpg"로 변환
  if (storageType === 'user-s3') {
    const pathParts = filePath.split('/');
    // 첫 번째 세그먼트(organizationId)를 제거하고 나머지 경로만 사용
    return pathParts.slice(1).join('/');
  }

  // 기타 경우: filePath 그대로 반환
  return filePath;
}

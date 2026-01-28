import {
  getExtensionFromPath,
  getResourceTypeFromExtension,
} from '@/common/types/cdn.types';

/**
 * CDN URL을 재작성하여 resourceType을 자동 주입
 *
 * @description
 * 확장자가 있으면 리소스 타입을 자동 감지하여 URL에 주입합니다.
 * 확장자가 없거나 인식할 수 없으면 '_unknown_' 마커를 주입하여
 * Guard에서 S3 파일을 분석하도록 합니다.
 *
 * 중요: 클라이언트는 절대 resourceType을 URL에 넣지 않습니다.
 * 항상 이 프록시 서버가 확장자 또는 파일 내용을 분석하여 판단합니다.
 *
 * @example
 * 입력: /cdn/v1/default/org-123/file.jpg
 * 출력: /cdn/v1/default/image/org-123/file.jpg (확장자로 resourceType 추론)
 *
 * @example
 * 입력: /cdn/v1/default/org-123/file (확장자 없음)
 * 출력: /cdn/v1/default/_unknown_/org-123/file (Guard에서 S3 파일 분석)
 *
 * @example
 * 입력: /cdn/v1/user-s3/org-123/file.xyz (알 수 없는 확장자)
 * 출력: /cdn/v1/user-s3/_unknown_/org-123/file.xyz (Guard에서 S3 파일 분석)
 *
 * @param url - 원본 URL
 * @returns 재작성된 URL (항상 resourceType 포함)
 */
export function rewriteCdnUrl(url: string): string {
  console.log('🔧 [URL Rewriter] 시작', { originalUrl: url });

  // /cdn/v1/로 시작하는 요청만 처리
  if (!url.startsWith('/cdn/v1/')) {
    console.log('⏭️  [URL Rewriter] CDN 요청 아님, 스킵');
    return url;
  }

  // 쿼리스트링 분리
  const [urlPath, queryString] = url.split('?');

  // ?url 파라미터가 있으면 URL 기반 변환 요청이므로 재작성 건너뛰기
  // UrlTransformController가 직접 처리
  if (queryString?.includes('url=')) {
    console.log(
      '⏭️  [URL Rewriter] ?url 파라미터 감지, URL 기반 변환 요청 → 재작성 스킵',
    );
    return url;
  }

  // split: ['', 'cdn', 'v1', 'default', 'dir', '']
  // filter: ['cdn', 'v1', 'default', 'dir']
  const pathParts = urlPath.split('/').filter((p) => p);

  console.log('📋 [URL Rewriter] URL 파싱', {
    urlPath,
    pathParts,
    pathPartsLength: pathParts.length,
  });

  // pathParts: ['cdn', 'v1', 'default|user-s3', ...restPath]
  if (pathParts.length < 4) {
    console.log('⚠️  [URL Rewriter] 비정상 URL 구조 (pathParts < 4)');
    return url;
  }

  const storageType = pathParts[2];
  if (!['default', 'user-s3'].includes(storageType)) {
    console.log('⚠️  [URL Rewriter] 지원하지 않는 storageType', {
      storageType,
    });
    return url;
  }

  const remainingParts = pathParts.slice(3);
  const filePath = remainingParts.join('/');

  console.log('🎯 [URL Rewriter] 파일 경로 추출', {
    storageType,
    filePath,
  });

  // 파일 확장자 추출
  const extension = getExtensionFromPath(filePath);

  console.log('🔍 [URL Rewriter] 확장자 확인', {
    filePath,
    extension: extension || '없음',
  });

  let resourceType: string;

  if (!extension) {
    // 확장자가 없으면 '_unknown_' 마커 사용 (Guard에서 S3 파일 분석으로 타입 결정)
    resourceType = '_unknown_';
    console.log('⚠️  [URL Rewriter] 확장자 없음 → _unknown_ 마커 적용', {
      filePath,
    });
  } else {
    // 확장자에서 리소스 타입 추출
    const detectedType = getResourceTypeFromExtension(extension);

    if (!detectedType) {
      // 확장자를 인식할 수 없으면 '_unknown_' 마커 사용
      resourceType = '_unknown_';
      console.log('⚠️  [URL Rewriter] 인식 불가 확장자 → _unknown_ 마커 적용', {
        extension,
        filePath,
      });
    } else {
      resourceType = detectedType;
      console.log('✅ [URL Rewriter] 확장자로 resourceType 결정', {
        extension,
        resourceType,
      });
    }
  }

  // resourceType을 경로에 자동 주입
  const rewrittenPathParts = [
    pathParts[0], // 'cdn'
    pathParts[1], // 'v1'
    pathParts[2], // 'default' | 'user-s3'
    resourceType, // 'image' | 'video' | ... | '_unknown_'
    ...remainingParts, // 나머지 경로
  ];

  const rewrittenPath = '/' + rewrittenPathParts.join('/');
  const finalUrl = rewrittenPath + (queryString ? `?${queryString}` : '');

  console.log('🏁 [URL Rewriter] 완료', {
    originalUrl: url,
    rewrittenPath,
    resourceType,
    queryString: queryString || '없음',
    finalUrl,
  });

  return finalUrl;
}

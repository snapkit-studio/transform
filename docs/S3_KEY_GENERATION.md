# S3 Key 생성 규칙

이 문서는 CloudFront origin path와 S3 key 생성 로직을 설명합니다.

## CloudFront Origin Path 구조

### Snapkit Storage

```
Origin Path: /cdn/v1/snapkit
```

**요청 흐름:**

```
1. 사용자 요청: https://cdn.snapkit.studio/c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg
2. CloudFront: /cdn/v1/snapkit/c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg
3. URL Rewriter: /cdn/v1/snapkit/image/c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg
4. CdnParams:
   - storageType: 'snapkit'
   - resourceType: 'image'
   - filePath: 'c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg'
5. buildS3Key: 'snapkit-c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg'
```

### User-S3 Storage

```
Origin Path: /cdn/v1/user-s3/{organizationId}
```

**요청 흐름:**

```
1. 사용자 요청: https://cdn.snapkit.studio/landing-page/fox.jpg
2. CloudFront: /cdn/v1/user-s3/org-456/landing-page/fox.jpg
3. URL Rewriter: /cdn/v1/user-s3/image/org-456/landing-page/fox.jpg
4. CdnParams:
   - storageType: 'user-s3'
   - resourceType: 'image'
   - filePath: 'org-456/landing-page/fox.jpg'
5. buildS3Key: 'landing-page/fox.jpg' (organization ID 제거됨)
```

## buildS3Key 함수 로직

```typescript
export function buildS3Key(
  storageType: string,
  filePath: string,
  organization?: OrganizationConfig,
): string {
  // snapkit: 'snapkit-' prefix 추가
  if (storageType === 'snapkit') {
    return `snapkit-${filePath}`;
  }

  // user-s3: 첫 번째 세그먼트(organizationId) 제거
  if (storageType === 'user-s3') {
    const pathParts = filePath.split('/');
    return pathParts.slice(1).join('/');
  }

  // 기타: filePath 그대로 반환
  return filePath;
}
```

## S3 버킷 구조

### Snapkit Storage (공용 버킷)

```
버킷: snapkit-cdn-prod
구조:
  snapkit-{organizationId}/
    landing-page/
      fox.jpg
    assets/
      logo.png
```

**특징:**

- 하나의 공용 S3 버킷 사용
- 조직별로 `snapkit-{organizationId}` prefix로 구분
- Snapkit이 버킷을 관리

### User-S3 Storage (고객 전용 버킷)

```
버킷: customer-bucket-prod (고객 소유)
구조:
  landing-page/
    fox.jpg
  assets/
    logo.png
```

**특징:**

- 고객이 소유한 개별 S3/R2 버킷 사용
- Organization ID가 CloudFront origin path에만 존재
- S3 key에는 organization ID 불필요 (이미 전용 버킷이므로)

## 테스트 케이스

### Snapkit Storage

```typescript
buildS3Key('snapkit', 'org-123/images/photo.jpg');
// => 'snapkit-org-123/images/photo.jpg'

buildS3Key(
  'snapkit',
  'c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg',
);
// => 'snapkit-c7634062-8152-4777-a7e0-11c6b2956f59/landing-page/fox.jpg'
```

### User-S3 Storage

```typescript
buildS3Key('user-s3', 'org-456/landing-page/fox.jpg');
// => 'landing-page/fox.jpg'

buildS3Key('user-s3', 'c7634062-8152-4777-a7e0-11c6b2956f59/assets/logo.png');
// => 'assets/logo.png'
```

## 주의사항

1. **Snapkit Storage**: filePath에 이미 organizationId가 포함되어 있음
2. **User-S3 Storage**: filePath의 첫 번째 세그먼트를 반드시 제거해야 함
3. CloudFront origin path가 organizationId를 추가하므로, 코드에서는 제거만 하면 됨
4. 빈 filePath나 organizationId만 있는 경우도 올바르게 처리해야 함

## 참고 파일

- 구현: `src/common/utils/s3-key.util.ts`
- 테스트: `src/common/utils/__tests__/s3-key.util.spec.ts`
- 사용처: 모든 CDN 서비스 (image, video, audio, document, font, icon, lottie, markdown, spreadsheet)

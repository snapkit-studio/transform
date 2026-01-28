# CURIOUS 고객사 CloudFront 설정 가이드

## 개요

이 문서는 CURIOUS 고객사가 자신의 S3 버킷과 CloudFront를 사용하여 Snapkit Image-Proxy를 통해 실시간 이미지 변환을 이용하는 방법을 설명합니다.

## 전제 조건

- AWS 계정 보유
- S3 버킷 생성 완료
- CloudFront Distribution 생성 가능 권한

---

## 1단계: S3 버킷 준비

### 1.1 S3 버킷 생성 (이미 있다면 생략)

AWS Console에서 S3 버킷을 생성합니다:

- 버킷 이름: `curious-assets-bucket` (예시)
- 리전: `ap-northeast-2` (서울)
- 퍼블릭 액세스 차단: **체크 해제 불필요** (Snapkit이 직접 접근)

### 1.2 파일 구조

원하는 대로 자유롭게 구성하세요:

```
s3://curious-assets-bucket/
  assets/
    logo.png
    banner.jpg
  images/
    product-1.jpg
    product-2.jpg
  videos/
    intro.mp4
```

### 1.3 IAM User 생성 및 권한 부여

1. AWS IAM에서 새 사용자 생성
2. 프로그래밍 방식 액세스 선택
3. 정책 연결:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::curious-assets-bucket",
        "arn:aws:s3:::curious-assets-bucket/*"
      ]
    }
  ]
}
```

4. Access Key와 Secret Access Key 저장 (이후 Snapkit에 전달)

---

## 2단계: CloudFront Distribution 생성

### 2.1 Distribution 기본 설정

AWS CloudFront Console에서 Distribution 생성:

**Origin 설정:**

- Origin Domain: `asset-transform.snapkit.studio`
- Origin Path: `/cdn/v1/user-s3/{YOUR_ORGANIZATION_ID}` (예: `/cdn/v1/user-s3/org-curious-123`)
- Protocol: `HTTPS only`
- Minimum Origin SSL Protocol: `TLSv1.2`

**중요**: `{YOUR_ORGANIZATION_ID}`는 Snapkit Dashboard의 Settings에서 확인한 실제 조직 ID로 교체하세요.

### 2.2 Custom Headers 설정 (중요!)

Origin → Custom Headers에 다음 헤더 추가:

| Header Name         | Value                                            |
| ------------------- | ------------------------------------------------ |
| `X-Snapkit-API-Key` | `sk_live_abc123...` (Snapkit Dashboard에서 생성) |

**주의**: API Key는 Snapkit Dashboard의 Settings → User S3 Storage에서 생성하세요.

### 2.3 Cache Behavior 설정

**Cache Policy:**

- Query strings: `All`
- Headers: `None`
- Cookies: `None`

**Cache TTL:**

- Minimum: `0`
- Maximum: `31536000` (1년)
- Default: `86400` (1일)

**Viewer Protocol Policy:**

- `Redirect HTTP to HTTPS`

### 2.4 Distribution 완료

Distribution이 배포 완료될 때까지 대기 (약 15-20분)

---

## 3단계: Snapkit Dashboard에서 API Key 생성

1. Snapkit Dashboard 로그인 (https://snapkit.studio)
2. Settings → API Keys 메뉴 이동
3. "Create API Key" 버튼 클릭
4. API Key 이름 입력 (예: "Production CloudFront")
5. "Create" 버튼 클릭
6. 생성된 API Key를 안전하게 복사 (**한 번만 표시됨**)
7. CloudFront Custom Headers에 설정 (2.2단계 참고)

**중요:**

- API Key는 생성 시 **한 번만** 표시되므로 반드시 안전하게 보관하세요
- 이 API Key는 CDN 접근뿐만 아니라 모든 API 작업(업로드, 조회 등)에 사용할 수 있습니다
- API Key 유출 시 Dashboard에서 즉시 재생성 가능
- 재생성 시 기존 API Key는 즉시 무효화됩니다

**보안 주의사항:**

- API Key는 CloudFront Custom Headers 또는 API 요청 헤더에 사용
- 코드나 공개 저장소에 노출 금지
- 필요시 Settings → API Keys에서 언제든지 API Key 관리 가능

---

## 4단계: URL 패턴 및 사용법

### 4.1 기본 URL 구조

```
https://YOUR_CLOUDFRONT_DOMAIN.cloudfront.net/{path}/{filename}
```

예시:

```
https://d123abc.cloudfront.net/assets/logo.png
https://d123abc.cloudfront.net/images/product-1.jpg
```

**참고**: Organization ID는 이미 Origin Path에 포함되어 있으므로, CloudFront URL에는 파일 경로만 포함하면 됩니다.

### 4.2 이미지 변환 파라미터

쿼리 파라미터로 실시간 변환:

**기본 변환:**

```
https://d123abc.cloudfront.net/assets/logo.png?w=400&h=300
```

**포맷 변환:**

```
https://d123abc.cloudfront.net/assets/logo.png?w=800&f=webp
```

**종횡비 유지 크롭:**

```
https://d123abc.cloudfront.net/images/banner.jpg?w=1200&ar=16-9&c=fill&g=center
```

### 4.3 지원 파라미터

| 파라미터 | 설명                             | 예시        |
| -------- | -------------------------------- | ----------- |
| `w`      | 너비 (px)                        | `w=800`     |
| `h`      | 높이 (px)                        | `h=600`     |
| `f`      | 포맷 (webp, avif, jpg, png)      | `f=webp`    |
| `q`      | 품질 (1-100)                     | `q=85`      |
| `ar`     | 종횡비 (하이픈 구분)             | `ar=16-9`   |
| `c`      | 크롭 모드 (fill, limit)          | `c=fill`    |
| `g`      | 크롭 위치 (center, north, south) | `g=center`  |
| `fit`    | 리사이즈 방식                    | `fit=cover` |
| `dpr`    | Device Pixel Ratio (1-4)         | `dpr=2`     |

---

## 5단계: 테스트

### 5.1 기본 접근 테스트

```bash
curl -I https://YOUR_CF_DOMAIN.cloudfront.net/assets/logo.png
```

성공 시 응답:

```
HTTP/2 200
content-type: image/png
cache-control: public, max-age=31536000
```

### 5.2 변환 테스트

```bash
curl -I "https://YOUR_CF_DOMAIN.cloudfront.net/assets/logo.png?w=400&f=webp"
```

성공 시 응답:

```
HTTP/2 200
content-type: image/webp
content-length: [변환된 크기]
```

### 5.3 오류 시 확인 사항

**404 Not Found:**

- S3 버킷에 파일이 실제로 존재하는지 확인
- 파일 경로가 정확한지 확인 (organizationId 포함 여부)
- S3 버킷 이름이 올바른지 확인

**401 Unauthorized:**

- CloudFront Custom Header의 API Key 확인
- Snapkit Dashboard에서 API Key가 올바르게 생성되었는지 확인
- API Key가 재생성되어 무효화되지 않았는지 확인

**403 Forbidden:**

- Organization ID가 URL에 올바르게 포함되었는지 확인
- 해당 Organization이 USER_S3 스토리지를 사용하는지 확인

**502 Bad Gateway:**

- CloudFront Origin 설정 확인
- Custom Headers가 정확히 설정되었는지 확인 (X-Snapkit-API-Key)

---

## 6단계: 프로덕션 배포

### 6.1 DNS 설정 (선택사항)

자체 도메인 사용 시:

1. CloudFront → Alternate Domain Names (CNAMEs)에 도메인 추가
   - 예: `cdn.curious.com`

2. ACM에서 SSL 인증서 발급
   - 리전: `us-east-1` (CloudFront는 반드시 버지니아 북부)

3. DNS에 CNAME 레코드 추가:
   ```
   cdn.curious.com → d123abc.cloudfront.net
   ```

### 6.2 모니터링 설정

CloudFront Metrics 활성화:

- Viewer Requests
- 4xx Error Rate
- 5xx Error Rate
- Total Cache Hit Rate

---

## 7. FAQ

### Q1: S3 버킷을 private으로 유지할 수 있나요?

A: 네, Snapkit이 IAM User로 직접 접근하므로 버킷을 public으로 만들 필요가 없습니다.

### Q2: 비용은 어떻게 계산되나요?

A: CloudFront 트래픽 비용과 S3 요청 비용이 고객사 AWS 계정으로 청구됩니다. Snapkit 변환 비용은 별도 협의됩니다.

### Q3: 파일을 업로드하면 바로 사용 가능한가요?

A: 네, S3에 업로드 즉시 CloudFront URL로 접근 가능합니다.

### Q4: API Key를 잃어버렸어요. 다시 확인할 수 있나요?

A: API Key는 생성 시 한 번만 표시됩니다. 분실 시 Snapkit Dashboard에서 재생성하세요. 재생성 시 기존 API Key는 즉시 무효화되므로 CloudFront Custom Headers도 업데이트해야 합니다.

### Q5: API Key는 얼마나 자주 변경해야 하나요?

A: 보안을 위해 90일마다 API Key 재생성을 권장합니다. API Key 유출이 의심되는 경우 즉시 재생성하세요.

### Q6: 여러 S3 버킷을 사용할 수 있나요?

A: 현재는 조직당 1개 버킷만 지원합니다. 추가 버킷이 필요한 경우 Snapkit에 문의하세요.

---

## 문의

기술 지원이 필요하신 경우:

- 이메일: support@snapkit.studio
- 문서: https://docs.snapkit.studio

---

**작성일**: 2024-01-15
**버전**: 1.0.0
**대상 고객사**: CURIOUS

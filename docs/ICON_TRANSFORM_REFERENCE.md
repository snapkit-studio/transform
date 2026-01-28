# 🎨 Snapkit Icon Transform 파라미터 완벽 가이드

SVG 아이콘 최적화 및 변환을 위한 Transform 파라미터 레퍼런스

---

## 📋 목차

- [개요](#개요)
- [지원 포맷](#지원-포맷)
- [전체 파라미터 목록](#전체-파라미터-목록)
- [실제 사용 사례](#실제-사용-사례)
- [파라미터 형식 규칙](#파라미터-형식-규칙)

---

## 개요

### Transform 파라미터 구조

```
?transform=<param1>:<value1>,<param2>:<value2>,<boolean_param>
```

**핵심 규칙:**

- 파라미터는 **콤마(,)**로 구분
- Key-Value는 **콜론(:)**으로 구분
- Boolean 파라미터는 값 없이 키만 사용

**예시:**

```
?transform=size:24,color:primary,optimize,format:png,dpr:2
           └──┬─┘ └────┬───┘ └──┬──┘ └────┬───┘ └─┬┘
             size    color    boolean   format   dpr
```

---

## 지원 포맷

### 입력 포맷

```
svg (SVG만 지원)
```

### 출력 포맷

```
svg, png, webp, avif, datauri
```

---

## 전체 파라미터 목록

| 카테고리 | 파라미터         | 타입    | 값/범위                                 | 설명                                  |
| -------- | ---------------- | ------- | --------------------------------------- | ------------------------------------- |
| **크기** | `size`           | number  | 1-2048                                  | 통일된 크기 (width, height 동시 설정) |
|          | `width`, `w`     | number  | 1-2048                                  | 너비 (픽셀)                           |
|          | `height`, `h`    | number  | 1-2048                                  | 높이 (픽셀)                           |
|          | `dpr`            | number  | 1.0-4.0                                 | Device Pixel Ratio (고밀도 화면)      |
| **색상** | `color`          | string  | hex, rgb, 키워드                        | 색상 변경 (fill과 동일)               |
|          | `fill`           | string  | hex, rgb, 키워드, `none`                | 채우기 색상                           |
|          | `stroke`         | string  | hex, rgb, 키워드                        | 선 색상                               |
|          | `strokeWidth`    | number  | 0.1-10                                  | 선 굵기                               |
| **SVG**  | `viewBox`        | string  | `x-y-w-h`                               | ViewBox 설정 (예: `0-0-24-24`)        |
|          | `optimize`       | boolean | -                                       | SVGO 최적화 활성화                    |
|          | `minify`         | boolean | -                                       | SVG 코드 압축 (공백 제거)             |
|          | `removeMetadata` | boolean | -                                       | 메타데이터 제거 (title, desc)         |
| **출력** | `format`         | string  | `svg`, `png`, `webp`, `avif`, `datauri` | 출력 포맷                             |
|          | `quality`        | number  | 1-100                                   | 품질 (래스터 변환 시)                 |

---

## 실제 사용 사례

### 1️⃣ 동적 색상 변경 - 다크 모드 대응

```
?transform=color:#ffffff,size:24
```

**결과:** 흰색 24×24 아이콘

**사용 시나리오:**

```jsx
// React 컴포넌트
const Icon = ({ isDark }) => (
  <img
    src={`/cdn/v1/icon/menu.svg?transform=color:${isDark ? '#ffffff' : '#000000'},size:24`}
    alt="메뉴 아이콘"
  />
);
```

---

### 2️⃣ 반응형 크기 조정

```
// 모바일: 16px
?transform=size:16,optimize

// 태블릿: 24px
?transform=size:24,optimize

// 데스크톱: 32px
?transform=size:32,optimize
```

**사용 시나리오:**

```html
<!-- Picture 엘리먼트로 반응형 구현 -->
<picture>
  <source
    media="(min-width: 1024px)"
    srcset="/cdn/v1/icon/logo.svg?transform=size:32,optimize"
  />
  <source
    media="(min-width: 768px)"
    srcset="/cdn/v1/icon/logo.svg?transform=size:24,optimize"
  />
  <img src="/cdn/v1/icon/logo.svg?transform=size:16,optimize" alt="로고" />
</picture>
```

---

### 3️⃣ SVG → PNG 변환 (PWA 아이콘)

```
// 192×192 (1x)
?transform=format:png,size:192,quality:100

// 384×384 (2x)
?transform=format:png,size:192,dpr:2,quality:100

// 512×512 (앱 아이콘)
?transform=format:png,size:512,quality:100
```

**사용 시나리오:**

```json
// manifest.json
{
  "icons": [
    {
      "src": "/cdn/v1/icon/app-icon.svg?transform=format:png,size:192,quality:100",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/cdn/v1/icon/app-icon.svg?transform=format:png,size:512,quality:100",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

---

### 4️⃣ 고밀도 디스플레이 대응 (Retina)

```
// 1x (기본)
?transform=size:24,dpr:1,format:png

// 2x (Retina)
?transform=size:24,dpr:2,format:png

// 3x (고밀도)
?transform=size:24,dpr:3,format:png
```

**결과:**

- 1x: 24×24 PNG
- 2x: 48×48 PNG
- 3x: 72×72 PNG

**사용 시나리오:**

```html
<img
  src="/cdn/v1/icon/star.svg?transform=size:24,format:png"
  srcset="
    /cdn/v1/icon/star.svg?transform=size:24,dpr:2,format:png 2x,
    /cdn/v1/icon/star.svg?transform=size:24,dpr:3,format:png 3x
  "
  alt="별점 아이콘"
/>
```

---

### 5️⃣ 아이콘 팩 최적화 - ViewBox 조정

```
// Material Design 24×24 → 20×20 조정
?transform=size:20,viewBox:0-0-24-24,optimize
```

**사용 시나리오:**

```tsx
// 디자인 시스템에서 통일된 크기 유지
const IconButton = ({ icon }) => (
  <button>
    <img
      src={`/cdn/v1/icon/${icon}.svg?transform=size:20,viewBox:0-0-24-24,optimize`}
      alt={icon}
    />
  </button>
);
```

---

### 6️⃣ 파일 크기 최적화 - 모바일 네트워크

```
?transform=optimize,minify,removeMetadata,size:16
```

**효과:**

- SVGO 최적화: 불필요한 코드 제거
- Minify: 공백 제거로 파일 크기 감소
- 메타데이터 제거: title, desc 태그 삭제

**사용 시나리오:**

```html
<!-- 모바일 네비게이션 아이콘 -->
<nav>
  <a href="/home">
    <img
      src="/cdn/v1/icon/home.svg?transform=optimize,minify,removeMetadata,size:16"
      alt="홈"
    />
  </a>
</nav>
```

---

### 7️⃣ Base64 Data URI - CSS 인라인

```
?transform=format:datauri,size:16
```

**결과:** `data:image/png;base64,iVBORw0KGg...`

**사용 시나리오:**

```css
/* CSS에 직접 삽입 (HTTP 요청 감소) */
.icon-home {
  background-image: url('/cdn/v1/icon/home.svg?transform=format:datauri,size:16');
  width: 16px;
  height: 16px;
}
```

---

### 8️⃣ 스타일 가이드 준수 - 일관된 선 굵기

```
// Outline 아이콘으로 변환
?transform=fill:none,stroke:#000000,strokeWidth:2,size:24
```

**사용 시나리오:**

```jsx
// 디자인 시스템의 Outline 아이콘 세트
const OutlineIcon = ({ name, color = '#000000' }) => (
  <img
    src={`/cdn/v1/icon/${name}.svg?transform=fill:none,stroke:${color},strokeWidth:2,size:24`}
    alt={name}
  />
);
```

---

### 9️⃣ 최적 포맷 제공 - Picture 엘리먼트

```html
<picture>
  <source
    srcset="/cdn/v1/icon/logo.svg?transform=format:avif,size:48"
    type="image/avif"
  />
  <source
    srcset="/cdn/v1/icon/logo.svg?transform=format:webp,size:48"
    type="image/webp"
  />
  <img src="/cdn/v1/icon/logo.svg?transform=format:png,size:48" alt="로고" />
</picture>
```

**브라우저별 최적 포맷:**

- Chrome/Edge: AVIF
- Safari/Firefox: WebP
- Legacy: PNG

---

### 🔟 Email 템플릿 - PNG 변환

```
?transform=format:png,size:32,quality:100
```

**이유:** Email 클라이언트는 SVG를 지원하지 않음

**사용 시나리오:**

```html
<!-- HTML Email -->
<table>
  <tr>
    <td>
      <img
        src="https://cdn.snapkit.studio/icon/email-icon.svg?transform=format:png,size:32,quality:100"
        alt="아이콘"
        width="32"
        height="32"
      />
    </td>
  </tr>
</table>
```

---

## 파라미터 형식 규칙

### 색상 값 형식

#### ✅ 유효한 색상 형식

```
#000000, #fff                  (Hex)
rgb(255,0,0), rgba(0,0,0,0.5)  (RGB/RGBA)
primary, secondary             (키워드)
black, white, red, blue        (CSS 색상명)
none                           (투명)
```

#### ❌ 잘못된 색상 형식

```
000000          (# 없음)
rgb(255 0 0)    (콤마 누락)
primary-500     (지원하지 않는 키워드)
```

### ViewBox 형식

```
viewBox:0-0-24-24  ✅ (하이픈 구분)
viewBox:0 0 24 24  ❌ (공백 구분)
```

### 크기 제한

```
size:24    ✅ (1-2048 범위 내)
size:3000  ❌ (최대값 초과)
size:0     ❌ (최소값 미만)
```

### DPR 범위

```
dpr:2      ✅ (1.0-4.0 범위 내)
dpr:5      ❌ (최대값 초과)
dpr:0.5    ❌ (최소값 미만)
```

---

## 성능 최적화 팁

### 1. 모바일 환경

```
?transform=optimize,minify,removeMetadata,size:16
```

- 파일 크기 최소화
- 네트워크 대역폭 절약

### 2. 캐싱 전략

```
Cache-Control: public, max-age=2592000, immutable
```

- 30일 캐싱
- 브라우저 및 CDN 캐시 활용

### 3. 포맷 선택

- **SVG:** 벡터 그래픽 유지, 작은 파일 크기
- **PNG:** 투명도 지원, Email 호환
- **WebP:** 압축률 우수, 대부분의 브라우저 지원
- **AVIF:** 최고 압축률, 최신 브라우저만 지원
- **DataURI:** CSS 인라인, HTTP 요청 제거

---

## 에러 처리

### 잘못된 파라미터

```
?transform=size:abc         → 무시됨 (NaN)
?transform=color:invalid    → 무시됨 (유효하지 않은 색상)
?transform=dpr:10           → 무시됨 (범위 초과)
```

### 지원하지 않는 포맷

```
?transform=format:jpg       → 에러 (SVG는 jpg 변환 미지원)
```

### 없는 아이콘

```
/cdn/v1/icon/nonexistent.svg → 404 Not Found
```

---

## 추가 리소스

- [Transform 통합 가이드](./ICON_INTEGRATION_GUIDE.md)
- [CDN Transform 레퍼런스](./CDN_TRANSFORM_REFERENCE.md)
- [Image-Proxy 문서](./README.md)

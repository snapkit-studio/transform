# 🎬 Snapkit Lottie Transform 파라미터 완벽 가이드

Lottie 애니메이션 최적화 및 변환을 위한 Transform 파라미터 레퍼런스

---

## 📋 목차

- [개요](#개요)
- [지원 포맷](#지원-포맷)
- [전체 파라미터 목록](#전체-파라미터-목록)
- [파라미터 상세 설명](#파라미터-상세-설명)
- [실제 사용 사례](#실제-사용-사례)
- [파라미터 형식 규칙](#파라미터-형식-규칙)
- [성능 최적화 팁](#성능-최적화-팁)
- [트러블슈팅](#트러블슈팅)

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
?transform=w:400,h:400,speed:1.5,loop,background:FF0000,format:png
           └──┬─┘ └──┬─┘ └───┬──┘ └┬┘ └─────┬──────┘ └────┬───┘
            width  height  speed  loop  background   format
```

---

## 지원 포맷

### 입력 포맷

```
lottie (JSON)
```

**MIME Type:** `application/json`

### 출력 포맷

| 포맷     | MIME Type          | 설명                       |
| -------- | ------------------ | -------------------------- |
| `lottie` | `application/json` | JSON 원본 (기본값)         |
| `png`    | `image/png`        | 정적 PNG 이미지 (썸네일)   |
| `jpg`    | `image/jpeg`       | 정적 JPEG 이미지 (썸네일)  |
| `gif`    | `image/gif`        | GIF 애니메이션             |
| `mp4`    | `video/mp4`        | MP4 비디오                 |
| `webm`   | `video/webm`       | WebM 비디오                |
| `auto`   | -                  | Accept 헤더 기반 자동 선택 |

---

## 전체 파라미터 목록

| 카테고리       | 파라미터      | 타입           | 값/범위           | 기본값   | 설명                           |
| -------------- | ------------- | -------------- | ----------------- | -------- | ------------------------------ |
| **크기**       | `w`, `width`  | number         | 1+                | 원본     | 너비 (픽셀)                    |
|                | `h`, `height` | number         | 1+                | 원본     | 높이 (픽셀)                    |
|                | `dpr`         | number         | 1.0-4.0           | 1.0      | Device Pixel Ratio (렌더링 시) |
| **애니메이션** | `speed`       | number         | 0.5-2.0           | 1.0      | 재생 속도 배율                 |
|                | `loop`        | boolean        | -                 | false    | 반복 재생 활성화               |
|                | `autoplay`    | boolean        | -                 | false    | 자동 재생 활성화               |
| **프레임**     | `start`       | number         | 0+                | 0        | 시작 프레임 번호               |
|                | `end`         | number         | 0+                | 마지막   | 종료 프레임 번호               |
| **시각**       | `background`  | string         | hex (3자리/6자리) | 투명     | 배경색                         |
| **썸네일**     | `thumbnail`   | boolean/number | -                 | false    | 정적 이미지 생성               |
| **출력**       | `format`      | string         | 위 지원 포맷 참고 | `lottie` | 출력 포맷                      |
|                | `quality`     | number         | 1-100             | 90       | 품질 (렌더링 시)               |

---

## 파라미터 상세 설명

### 크기 조정

#### `width` / `w` - 너비

- **타입:** number
- **범위:** 1 이상
- **동작:** Lottie JSON의 `w` 필드 수정
- **예시:** `w:400` → 400px 너비

```javascript
// 원본 Lottie JSON
{ "w": 512, "h": 512, ... }

// transform=w:400 적용 후
{ "w": 400, "h": 512, ... }
```

#### `height` / `h` - 높이

- **타입:** number
- **범위:** 1 이상
- **동작:** Lottie JSON의 `h` 필드 수정
- **예시:** `h:300` → 300px 높이

#### `dpr` - Device Pixel Ratio

- **타입:** number
- **범위:** 1.0 ~ 4.0
- **동작:** 렌더링 시 해상도 배율 적용 (JSON에는 저장 안 됨)
- **예시:** `dpr:2` → Retina 디스플레이용 2배 해상도

**사용 예시:**

```
?transform=w:200,h:200,dpr:2,format:png
→ 400×400 PNG 생성 (화면에는 200×200 표시)
```

---

### 애니메이션 제어

#### `speed` - 재생 속도

- **타입:** number
- **범위:** 0.5 ~ 2.0
- **기본값:** 1.0
- **동작:** Lottie JSON의 `fr` (frame rate) 필드를 배율만큼 곱함
- **예시:**
  - `speed:0.5` → 0.5배 느리게 (원본 30fps → 15fps)
  - `speed:1.5` → 1.5배 빠르게 (원본 30fps → 45fps)
  - `speed:2.0` → 2배 빠르게 (원본 30fps → 60fps)

**JSON 변환 예시:**

```javascript
// 원본
{ "fr": 30, ... }

// transform=speed:1.5 적용 후
{ "fr": 45, ... }
```

#### `loop` - 반복 재생

- **타입:** boolean
- **기본값:** false
- **동작:** Lottie JSON의 `loop` 필드 설정
- **예시:** `loop` → 무한 반복

#### `autoplay` - 자동 재생

- **타입:** boolean
- **기본값:** false
- **동작:** JSON에 `autoplay` 필드 추가 (클라이언트 라이브러리에서 사용)
- **예시:** `autoplay` → 로드 시 즉시 재생

---

### 프레임 범위 제어

#### `start` - 시작 프레임

- **타입:** number
- **범위:** 0 이상
- **기본값:** 0
- **동작:** Lottie JSON의 `ip` (in point) 필드 설정
- **예시:** `start:30` → 30번째 프레임부터 시작

#### `end` - 종료 프레임

- **타입:** number
- **범위:** 0 이상
- **기본값:** 원본의 마지막 프레임
- **동작:** Lottie JSON의 `op` (out point) 필드 설정
- **예시:** `end:90` → 90번째 프레임에서 종료

**프레임 범위 지정 예시:**

```javascript
// 원본 (0~120 프레임)
{ "ip": 0, "op": 120, ... }

// transform=start:30,end:90 적용 후 (30~90 프레임만 포함)
{ "ip": 30, "op": 90, ... }
```

**활용 사례:**

- 긴 애니메이션에서 특정 구간만 추출
- 인트로/아웃트로 제거
- 루프 구간 지정

---

### 시각적 설정

#### `background` - 배경색

- **타입:** string (16진수 색상)
- **범위:** 3자리 또는 6자리 hex (# 없이)
- **기본값:** 투명
- **동작:** Solid 배경 레이어를 Lottie JSON에 추가
- **예시:**
  - `background:FFFFFF` → 흰색 배경
  - `background:000` → 검은색 배경
  - `background:FF0000` → 빨간색 배경

**JSON 변환 예시:**

```javascript
// transform=background:FFFFFF 적용 후
{
  "layers": [
    {
      "ty": 1,              // Solid layer
      "nm": "Background",
      "sc": "FFFFFF",       // Hex color
      "sw": 400,            // Width
      "sh": 400,            // Height
      ...
    },
    ...기존 레이어들
  ]
}
```

**주의사항:**

- ✅ `background:FFFFFF` (올바름)
- ✅ `background:FFF` (올바름)
- ❌ `background:#FFFFFF` (# 포함 불가)
- ❌ `background:white` (키워드 불가)

---

### 썸네일 생성

#### `thumbnail` - 정적 이미지 추출

- **타입:** boolean | number
- **기본값:** false
- **동작:**
  - boolean: 첫 프레임(0)을 이미지로 변환
  - number: 지정된 프레임을 이미지로 변환
- **예시:**
  - `thumbnail` → 0번째 프레임
  - `thumbnail:60` → 60번째 프레임

**⚠️ 중요:**

- `format`이 `png` 또는 `jpg`일 때만 사용
- `format`이 `gif`, `mp4`, `webm`이면 전체 애니메이션 렌더링 (thumbnail 무시)

**사용 예시:**

```
# PNG 썸네일 (첫 프레임)
?transform=format:png,thumbnail,w:800,h:600

# PNG 썸네일 (60번째 프레임)
?transform=format:png,thumbnail:60,w:400,h:400

# GIF 애니메이션 (thumbnail 무시됨)
?transform=format:gif,w:300,h:300
```

---

### 출력 포맷

#### `format` - 출력 포맷

- **타입:** string
- **허용 값:** `lottie`, `png`, `jpg`, `gif`, `mp4`, `webm`, `auto`
- **기본값:** `lottie`

| 포맷     | 동작                              | 사용 사례                |
| -------- | --------------------------------- | ------------------------ |
| `lottie` | JSON 수정 후 반환                 | Lottie 라이브러리로 재생 |
| `png`    | 정적 PNG 이미지 (thumbnail 필요)  | 미리보기, OG 이미지      |
| `jpg`    | 정적 JPEG 이미지 (thumbnail 필요) | 경량 미리보기            |
| `gif`    | GIF 애니메이션 (전체)             | 레거시 환경, 이메일      |
| `mp4`    | MP4 비디오 (전체)                 | 비디오 태그 재생         |
| `webm`   | WebM 비디오 (전체)                | 웹 비디오 최적화         |
| `auto`   | Accept 헤더 기반 선택             | 자동 포맷 협상           |

#### `quality` - 품질

- **타입:** number
- **범위:** 1 ~ 100
- **기본값:** 90
- **동작:** 렌더링 시 JPEG 품질 설정
- **예시:** `quality:85` → 85% 품질

---

## 실제 사용 사례

### 1️⃣ JSON 크기 조정 (클라이언트에서 재생)

```
?transform=w:400,h:400
```

**결과:** 400×400 크기로 Lottie JSON 수정

**사용 시나리오:**

```jsx
import Lottie from 'lottie-react';

<Lottie src="/cdn/v1/anim/loading.json?transform=w:400,h:400" loop autoplay />;
```

**효과:**

- Lottie JSON의 `w`, `h` 필드만 수정
- 파일 크기 변화 없음 (매우 빠름)
- 클라이언트 라이브러리가 수정된 크기로 렌더링

---

### 2️⃣ 애니메이션 속도 조절

```
?transform=speed:1.5,loop
```

**결과:** 1.5배 빠른 재생, 무한 반복

**사용 시나리오:**

```html
<!-- 빠른 로딩 스피너 -->
<lottie-player
  src="/cdn/v1/anim/spinner.json?transform=speed:1.5,loop"
  autoplay
/>
```

**효과:**

- Frame rate를 1.5배로 증가 (30fps → 45fps)
- 애니메이션이 빠르게 재생됨
- Loop 활성화

---

### 3️⃣ 특정 구간만 추출

```
?transform=start:30,end:90,w:600,h:600
```

**결과:** 30~90 프레임만 포함, 600×600 크기

**사용 시나리오:**

```jsx
// 긴 애니메이션에서 루프 구간만 추출
const loopAnim = '/cdn/v1/anim/full.json?transform=start:30,end:90,loop';

<Lottie src={loopAnim} loop autoplay />;
```

**효과:**

- 원본에서 60프레임 분량만 추출
- 파일 크기 감소
- 로딩 시간 단축

---

### 4️⃣ 다크 모드 대응 (배경색 추가)

```jsx
const bgColor = isDarkMode ? '1F1F1F' : 'FFFFFF';
const animUrl = `/cdn/v1/anim/icon.json?transform=background:${bgColor},w:200,h:200`;

<Lottie src={animUrl} autoplay />;
```

**결과:**

- 라이트 모드: 흰색 배경
- 다크 모드: 어두운 배경

**효과:**

- 투명 배경 애니메이션에 배경색 추가
- 모드 전환 시 자동 대응
- Solid 레이어가 JSON에 추가됨

---

### 5️⃣ PNG 썸네일 추출 (OG 이미지)

```html
<!-- Open Graph 메타 태그 -->
<meta
  property="og:image"
  content="/cdn/v1/anim/hero.json?transform=format:png,thumbnail,w:1200,h:630,quality:85"
/>
```

**결과:** 1200×630 PNG 이미지 (첫 프레임)

**효과:**

- 소셜 미디어 공유용 정적 이미지 생성
- Lottie 애니메이션 미리보기
- 빠른 로딩

---

### 6️⃣ 특정 프레임 PNG 추출

```jsx
// 60번째 프레임을 400×400 PNG로 추출
const preview =
  '/cdn/v1/anim/demo.json?transform=format:png,thumbnail:60,w:400,h:400,quality:85';

<img src={preview} alt="애니메이션 미리보기" />;
```

**효과:**

- 원하는 프레임을 정확히 지정
- 애니메이션의 대표 프레임 선택
- 미리보기 생성

---

### 7️⃣ GIF 애니메이션 변환 (레거시 지원)

```html
<!-- 레거시 환경에서 사용 -->
<img
  src="/cdn/v1/anim/loader.json?transform=format:gif,w:100,h:100,quality:75"
  alt="로딩 중"
/>
```

**결과:** 100×100 GIF 애니메이션

**효과:**

- Lottie 지원 안 되는 환경에서 사용
- 이메일, 오래된 브라우저
- 전체 애니메이션 포함

---

### 8️⃣ MP4 비디오 변환

```html
<!-- 비디오 태그로 재생 -->
<video autoplay loop muted playsinline>
  <source
    src="/cdn/v1/anim/splash.json?transform=format:mp4,w:800,h:800,quality:90,background:FFFFFF"
    type="video/mp4"
  />
</video>
```

**결과:** 흰 배경의 800×800 MP4 비디오

**효과:**

- 비디오 태그로 재생 가능
- 배경색 포함
- 고품질 렌더링

---

### 9️⃣ 일회성 애니메이션 (속도 조절)

```jsx
// 성공 체크마크 (느리게, 루프 없음)
<Lottie
  src="/cdn/v1/anim/success.json?transform=speed:0.8,start:0,end:120"
  loop={false}
  autoplay
/>
```

**결과:** 0.8배 느린 속도, 0~120 프레임, 1회 재생

**효과:**

- 눈에 잘 보이는 속도
- 정확한 구간 제어
- 반복 없이 1회만 재생

---

### 🔟 Retina 디스플레이 최적화

```jsx
// 고해상도 PNG 썸네일
<img
  src="/cdn/v1/anim/icon.json?transform=w:200,h:200,dpr:2,format:png,thumbnail,quality:80"
  style={{ width: '200px', height: '200px' }}
  alt="아이콘"
/>
```

**결과:** 400×400 PNG (화면에는 200×200 표시)

**효과:**

- Retina 디스플레이에서 선명함
- DPR 2 적용 (실제 2배 해상도)
- 자동 다운스케일링

---

### 1️⃣1️⃣ 모바일 최적화 (크기 + 속도)

```jsx
const isMobile = window.innerWidth < 768;
const animUrl = isMobile
  ? '/cdn/v1/anim/hero.json?transform=w:300,h:300,speed:1.2,loop'
  : '/cdn/v1/anim/hero.json?transform=w:600,h:600,loop';

<Lottie src={animUrl} autoplay />;
```

**효과:**

- 모바일: 작은 크기 + 빠른 속도
- 데스크톱: 큰 크기 + 정상 속도
- 성능 최적화

---

### 1️⃣2️⃣ WebM 비디오 (웹 최적화)

```html
<video autoplay loop muted playsinline>
  <source
    src="/cdn/v1/anim/bg.json?transform=format:webm,w:1920,h:1080,quality:75"
    type="video/webm"
  />
  <source
    src="/cdn/v1/anim/bg.json?transform=format:mp4,w:1920,h:1080,quality:75"
    type="video/mp4"
  />
</video>
```

**효과:**

- WebM 우선 (용량 작음)
- MP4 폴백
- 배경 비디오 최적화

---

## 파라미터 형식 규칙

### ✅ 올바른 형식

```
✅ ?transform=w:400,h:400
✅ ?transform=format:png,thumbnail,quality:85
✅ ?transform=speed:1.5,loop,autoplay
✅ ?transform=start:30,end:90,w:600,h:600
✅ ?transform=background:FF0000,w:800,h:600
```

### ❌ 잘못된 형식

```
❌ ?transform=width=400,height=400      (= 대신 : 사용)
❌ ?transform=w:400&h:400               (& 대신 , 사용)
❌ ?transform=background:#FF0000        (# 제외)
❌ ?transform=thumbnail:true            (boolean은 값 없이)
❌ ?transform=loop:true                 (boolean은 값 없이)
```

---

## 성능 최적화 팁

### 1. JSON 크기 조정이 가장 빠름

```
?transform=w:400,h:400
```

**이유:**

- JSON 필드만 수정 (ms 단위)
- 렌더링 없음
- 파일 크기 변화 없음

---

### 2. 프레임 범위 지정으로 용량 절감

```
?transform=start:30,end:90
```

**효과:**

- 불필요한 프레임 제거
- JSON 크기 감소
- 로딩 시간 단축

---

### 3. 포맷별 용량 비교

| 포맷 | 용량      | 사용 사례       |
| ---- | --------- | --------------- |
| JSON | 가장 작음 | 클라이언트 재생 |
| PNG  | 중간      | 정적 미리보기   |
| JPEG | 작음      | 경량 미리보기   |
| GIF  | 큼        | 레거시 환경     |
| MP4  | 중간~큼   | 비디오 재생     |
| WebM | 중간      | 웹 비디오       |

---

### 4. Quality 설정 가이드

| Quality | 용도                |
| ------- | ------------------- |
| 60-70   | 빠른 로딩 우선      |
| 75-85   | 균형 (권장)         |
| 90-95   | 고품질              |
| 100     | 최고 품질 (용량 큼) |

---

### 5. DPR 사용 전략

```jsx
// srcSet 활용
<img
  srcSet="
    /cdn/v1/anim.json?transform=w:200,dpr:1,format:png,thumbnail 1x,
    /cdn/v1/anim.json?transform=w:200,dpr:2,format:png,thumbnail 2x,
    /cdn/v1/anim.json?transform=w:200,dpr:3,format:png,thumbnail 3x
  "
  src="/cdn/v1/anim.json?transform=w:200,format:png,thumbnail"
  alt="아이콘"
/>
```

---

## 트러블슈팅

### Q1: 배경색이 적용되지 않아요

**원인:** 배경색 포맷 오류

```
❌ ?transform=background:#FFFFFF  (# 포함)
❌ ?transform=background:white    (키워드 사용)
✅ ?transform=background:FFFFFF   (올바름)
✅ ?transform=background:FFF      (올바름)
```

---

### Q2: Thumbnail이 생성되지 않아요

**원인:** `format`이 `png` 또는 `jpg`가 아님

```
❌ ?transform=thumbnail          (format 없음 → lottie 반환)
✅ ?transform=format:png,thumbnail
✅ ?transform=format:jpg,thumbnail:30
```

---

### Q3: GIF로 변환했는데 thumbnail 파라미터가 무시돼요

**정상 동작입니다!**

- `format:gif` → 전체 애니메이션 GIF
- `format:png,thumbnail` → 정적 PNG 이미지

```
# GIF 애니메이션 (전체)
?transform=format:gif,w:300,h:300

# PNG 썸네일 (정적)
?transform=format:png,thumbnail,w:300,h:300
```

---

### Q4: Speed 파라미터가 적용되지 않아요

**원인:** 범위를 벗어남

```
❌ ?transform=speed:3.0    (2.0 초과)
❌ ?transform=speed:0.1    (0.5 미만)
✅ ?transform=speed:0.5    (최소값)
✅ ?transform=speed:2.0    (최대값)
```

---

### Q5: 프레임 범위를 지정했는데 원본 그대로 나와요

**원인:** `start`, `end` 값 검증 실패

```
❌ ?transform=start:-10         (음수)
❌ ?transform=start:abc         (숫자 아님)
✅ ?transform=start:30,end:90   (올바름)
```

---

## 📞 문의 및 지원

- **문서 버전:** v1.0.0
- **최종 업데이트:** 2025-01-07
- **작성자:** Snapkit CDN Team
- **관련 문서:**
  - [CDN Transform 전체 레퍼런스](./CDN_TRANSFORM_REFERENCE.md)
  - [Lottie Integration Guide](./LOTTIE_INTEGRATION_GUIDE.md) (예정)

---

## 🔗 참고 자료

- [Lottie 공식 문서](https://airbnb.io/lottie/)
- [Puppeteer-Lottie](https://github.com/transitive-bullshit/puppeteer-lottie)
- [Lottie Web](https://github.com/airbnb/lottie-web)
- [Lottie React](https://www.npmjs.com/package/lottie-react)

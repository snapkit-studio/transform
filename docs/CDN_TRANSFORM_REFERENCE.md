# 📚 Snapkit CDN Transform 파라미터 완벽 가이드

모든 CDN 리소스 타입(Image, Video, Audio, Document, Font)의 Transform 파라미터 레퍼런스

---

## 📋 목차

- [개요](#개요)
- [공통 파라미터](#공통-파라미터)
- [Image Transform](#-image-transform)
- [Video Transform](#-video-transform)
- [Audio Transform](#-audio-transform)
- [Document Transform](#-document-transform)
- [Font Transform](#-font-transform)
- [Lottie Transform](#-lottie-transform)
- [Model Transform](#-model-transform)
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
?transform=w:800,h:600,format:webp,quality:85,grayscale
           └─┬─┘ └─┬─┘ └─────┬────┘ └────┬───┘ └───┬──┘
            width  height    format      quality   boolean
```

---

## 공통 파라미터

모든 리소스 타입에서 사용 가능한 파라미터

| 파라미터       | 타입   | 범위/값 | 설명                             |
| -------------- | ------ | ------- | -------------------------------- |
| `w` / `width`  | number | 1+      | 너비 (픽셀)                      |
| `h` / `height` | number | 1+      | 높이 (픽셀)                      |
| `quality`      | number | 1-100   | 출력 품질                        |
| `dpr`          | number | 1.0-4.0 | Device Pixel Ratio (고밀도 화면) |
| `format`       | string | -       | 출력 포맷 (리소스별 상이)        |

---

## 🖼️ Image Transform

### 지원 포맷

```
jpeg, jpg, png, webp, avif, gif, tiff, tif, auto
```

### 전체 파라미터 목록

| 카테고리 | 파라미터      | 타입    | 값/범위                                         | 설명                            |
| -------- | ------------- | ------- | ----------------------------------------------- | ------------------------------- |
| **크기** | `w`, `width`  | number  | 1-8192                                          | 너비                            |
|          | `h`, `height` | number  | 1-8192                                          | 높이                            |
|          | `fit`         | string  | `contain`, `cover`, `fill`, `inside`, `outside` | 리사이즈 방식                   |
|          | `dpr`         | number  | 1.0-4.0                                         | 디바이스 픽셀 비율              |
| **크롭** | `ar`          | string  | `16-9`, `1-1`, `4-3` 등                         | 종횡비                          |
|          | `c`           | string  | `fill`, `limit`                                 | 크롭 모드                       |
|          | `g`           | string  | `center`, `north`, `south`, `east`, `west`      | 크롭 위치                       |
|          | `extract`     | string  | `x-y-w-h`                                       | 영역 추출 (예: `10-20-100-200`) |
| **효과** | `rotation`    | number  | -360~360                                        | 회전 각도                       |
|          | `blur`        | number  | 0-20                                            | 블러 강도                       |
|          | `grayscale`   | boolean | -                                               | 그레이스케일 변환               |
|          | `flip`        | boolean | -                                               | 상하 뒤집기                     |
|          | `flop`        | boolean | -                                               | 좌우 뒤집기                     |
| **출력** | `format`      | string  | 위 지원 포맷 참고                               | 출력 포맷                       |
|          | `quality`     | number  | 1-100                                           | 이미지 품질                     |

### 실제 사용 사례

#### 1️⃣ 반응형 웹 - 모바일 썸네일

```
?transform=w:375,h:667,fit:cover,format:webp,quality:75,dpr:2
```

**결과:** 750×1334 WebP (iPhone용 고해상도)

**사용 시나리오:**

```html
<!-- 모바일 제품 카드 -->
<img
  src="/cdn/v1/products/shoe.jpg?transform=w:375,h:667,fit:cover,format:webp,quality:75,dpr:2"
  alt="신발 상품 이미지"
/>
```

---

#### 2️⃣ 블로그 히어로 이미지

```
?transform=w:1200,h:630,fit:cover,g:center,format:webp,quality:85
```

**결과:** 1200×630 WebP, 중앙 크롭

**사용 시나리오:**

```html
<!-- Open Graph 메타 태그 -->
<meta
  property="og:image"
  content="/cdn/v1/blog/hero.jpg?transform=w:1200,h:630,fit:cover,g:center,format:webp,quality:85"
/>
```

---

#### 3️⃣ 정사각형 프로필 아바타

```
?transform=ar:1-1,c:fill,w:200,h:200,format:webp,quality:90
```

**결과:** 200×200 정사각형 WebP

**사용 시나리오:**

```tsx
// React 컴포넌트
<Avatar
  src={`/cdn/v1/users/${userId}/avatar.jpg?transform=ar:1-1,c:fill,w:200,h:200,format:webp,quality:90`}
  size="large"
/>
```

---

#### 4️⃣ 고해상도 디스플레이용 상품 이미지

```
?transform=w:800,h:600,dpr:3,format:avif,quality:85
```

**결과:** 2400×1800 AVIF (실제 표시는 800×600)

**사용 시나리오:**

```jsx
// Retina 디스플레이 최적화
<picture>
  <source
    srcSet="/cdn/v1/product.jpg?transform=w:800,h:600,dpr:3,format:avif,quality:85"
    type="image/avif"
  />
  <img
    src="/cdn/v1/product.jpg?transform=w:800,h:600,dpr:2,format:webp,quality:85"
    alt="상품 이미지"
  />
</picture>
```

---

#### 5️⃣ 블러 처리된 배경 이미지

```
?transform=w:1920,h:1080,blur:15,quality:60,format:webp
```

**결과:** 블러 처리된 1920×1080 WebP

**사용 시나ري오:**

```css
/* CSS 배경 이미지 */
.hero-section {
  background-image: url('/cdn/v1/bg.jpg?transform=w:1920,h:1080,blur:15,quality:60,format:webp');
  background-size: cover;
}
```

---

#### 6️⃣ 그레이스케일 + 회전

```
?transform=w:500,h:500,rotation:90,grayscale,format:jpeg,quality:80
```

**결과:** 90도 회전 + 흑백 변환

---

#### 7️⃣ 특정 영역 추출

```
?transform=extract:100-50-400-300,format:png
```

**결과:** x=100, y=50 위치에서 400×300 크기 추출

**사용 시나리오:**

```js
// 이미지 편집기에서 특정 영역 추출
const croppedUrl = `/cdn/v1/photo.jpg?transform=extract:${x}-${y}-${width}-${height},format:png`;
```

---

## 🎬 Video Transform (Shallow Features + Basic Transform)

> **✨ v2.2 변경사항 (2025-01)**
>
> - **기본 변환 추가**: 리사이징, 크롭, 플립, 회전, FPS 조정
> - **메모리 효율적**: t3a.medium 인스턴스에서 안정적 처리
> - **대역폭 절감**: 리사이징으로 50-70% 파일 크기 감소
> - **기존 기능 유지**: 썸네일 추출, 프리뷰 생성, 포맷 변환

> **⚠️ v2.0 변경사항 (2025-01)**
>
> - **DEEP → SHALLOW**: 필수 기능만 제공으로 변경
> - **제거된 기능**: 코덱 선택, 비트레이트 세밀 조정, 시간 범위 편집
> - **유지된 기능**: 썸네일 추출, 프리뷰 생성, 간단한 트랜스코딩 (mp4/webm)
> - [마이그레이션 가이드](./VIDEO_MIGRATION_GUIDE.md) 참고

### 🎯 Shallow Features 철학

Snapkit Video Transform은 **필수 기능만 제공**합니다:

1. **썸네일/포스터 추출** - 비디오 플레이어의 poster 이미지
2. **애니메이션 프리뷰** - hover 효과용 짧은 움짤
3. **간단한 트랜스코딩** - 웹 호환 포맷 변환 (MOV → MP4)
4. **기본 변환** (v2.2 추가) - 리사이징, 크롭, 플립, 회전, FPS 조정

**제공하지 않는 기능:**

- ❌ 고급 코덱 선택 (h265, av1 등)
- ❌ 비트레이트 세밀 조정
- ❌ 시간 범위 편집 (start, end, duration)
- ❌ 워터마크, 손떨림 보정 등 고급 효과

**권장 대안:** 전문 비디오 처리가 필요하면 AWS MediaConvert, Cloudinary 사용

### 지원 포맷

```
✅ 웹 호환 포맷: mp4, webm
❌ 제거된 포맷: avi, mov, mkv, flv, wmv, m4v
```

### ✅ 지원되는 파라미터

| 카테고리   | 파라미터    | 타입            | 값/범위                            | 설명                           |
| ---------- | ----------- | --------------- | ---------------------------------- | ------------------------------ |
| **포맷**   | `format`    | string          | `mp4`, `webm`                      | 웹 호환 포맷 변환              |
| **썸네일** | `thumbnail` | boolean\|number | `true` 또는 초 단위 시간           | 썸네일/포스터 추출             |
| **프리뷰** | `preview`   | boolean\|number | `true` 또는 1-10초                 | 애니메이션 프리뷰 생성         |
| **크기**   | `width`     | number          | 1+                                 | 비디오 너비 (픽셀)             |
|            | `height`    | number          | 1+                                 | 비디오 높이 (픽셀)             |
| **크롭**   | `crop`      | string          | `w:h:x:y`                          | 크롭 영역 (w,h 필수, x,y 선택) |
| **효과**   | `flip`      | string          | `h`, `v`, `horizontal`, `vertical` | 좌우/상하 반전                 |
|            | `rotate`    | number          | `90`, `180`, `270`                 | 회전 각도                      |
|            | `fps`       | number          | 1-60                               | 프레임레이트 조정              |

### ✅ 실제 사용 사례

#### 1️⃣ 썸네일/포스터 추출 (가장 일반적)

**첫 프레임 추출:**

```
?transform=thumbnail
```

또는

```
?transform=thumbnail:true
```

**특정 시점 추출 (5.5초):**

```
?transform=thumbnail:5.5
```

**결과:** JPEG 이미지

**사용 시나리오:**

```jsx
// 비디오 플레이어 포스터 이미지
<video poster={`/cdn/v1/video.mp4?transform=thumbnail:5`} controls>
  <source src="/cdn/v1/video.mp4" type="video/mp4" />
</video>;

// 썸네일 갤러리
{
  videos.map((video) => (
    <img
      src={`/cdn/v1/${video.path}?transform=thumbnail:1`}
      alt={video.title}
    />
  ));
}
```

---

#### 2️⃣ 애니메이션 프리뷰 (hover 효과)

**기본 3초 프리뷰:**

```
?transform=preview
```

또는

```
?transform=preview:true
```

**커스텀 길이 (5초):**

```
?transform=preview:5
```

**결과:** 짧은 MP4 비디오 (작은 크기, 오디오 없음)

**사용 시나리오:**

```jsx
// 마우스 오버 시 프리뷰 재생
function VideoCard({ videoPath }) {
  const [isHovering, setIsHovering] = useState(false);

  return (
    <div
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {isHovering ? (
        <video autoplay muted loop>
          <source
            src={`/cdn/v1/${videoPath}?transform=preview:3`}
            type="video/mp4"
          />
        </video>
      ) : (
        <img
          src={`/cdn/v1/${videoPath}?transform=thumbnail:1`}
          alt="Video thumbnail"
        />
      )}
    </div>
  );
}
```

---

#### 3️⃣ 간단한 트랜스코딩 (웹 호환 포맷)

**MOV → MP4:**

```
?transform=format:mp4
```

**AVI → WebM:**

```
?transform=format:webm
```

**결과:** 웹에서 재생 가능한 포맷

**사용 시나리오:**

```jsx
// Apple 포맷(MOV) → 웹 호환 포맷(MP4)
<video controls>
  <source
    src={`/cdn/v1/video.mov?transform=format:mp4`}
    type="video/mp4"
  />
</video>

// WebM 우선, MP4 폴백
<video controls>
  <source
    src={`/cdn/v1/video.avi?transform=format:webm`}
    type="video/webm"
  />
  <source
    src={`/cdn/v1/video.avi?transform=format:mp4`}
    type="video/mp4"
  />
</video>
```

---

#### 4️⃣ 리사이징 (v2.2 신규)

**너비만 지정 (비율 유지):**

```
?transform=width:1280
```

**너비와 높이 지정 (정확한 크기):**

```
?transform=width:1920,height:1080
```

**결과:** 지정된 크기의 비디오, 50-70% 파일 크기 감소

**사용 시나리오:**

```jsx
// 모바일용 비디오 (파일 크기 절감)
<video controls>
  <source
    src={`/cdn/v1/video.mp4?transform=width:720`}
    type="video/mp4"
  />
</video>

// 소셜 미디어 최적화 (정사각형)
<video controls>
  <source
    src={`/cdn/v1/video.mp4?transform=width:1080,height:1080`}
    type="video/mp4"
  />
</video>
```

---

#### 5️⃣ 크롭 (v2.2 신규)

**중앙 크롭 (800x600, 좌상단 0,0):**

```
?transform=crop:800:600
```

**특정 영역 크롭 (x=100, y=50부터):**

```
?transform=crop:800:600:100:50
```

**사용 시나리오:**

```jsx
// 비디오 중앙만 추출 (세로형 영상 → 정사각형)
<video controls>
  <source
    src={`/cdn/v1/vertical.mp4?transform=crop:1080:1080`}
    type="video/mp4"
  />
</video>
```

---

#### 6️⃣ 플립 및 회전 (v2.2 신규)

**좌우 반전:**

```
?transform=flip:h
```

**상하 반전:**

```
?transform=flip:v
```

**시계방향 90도 회전:**

```
?transform=rotate:90
```

**180도 회전:**

```
?transform=rotate:180
```

**사용 시나리오:**

```jsx
// 셀카 비디오 좌우 반전 (미러 모드 → 정상)
<video controls>
  <source
    src={`/cdn/v1/selfie.mp4?transform=flip:h`}
    type="video/mp4"
  />
</video>

// 세로 촬영 → 가로로 회전
<video controls>
  <source
    src={`/cdn/v1/vertical.mp4?transform=rotate:90`}
    type="video/mp4"
  />
</video>
```

---

#### 7️⃣ FPS 조정 (v2.2 신규)

**30 FPS로 변환:**

```
?transform=fps:30
```

**24 FPS (영화 느낌):**

```
?transform=fps:24
```

**사용 시나리오:**

```jsx
// 60 FPS 영상 → 30 FPS (파일 크기 절감)
<video controls>
  <source src={`/cdn/v1/high-fps.mp4?transform=fps:30`} type="video/mp4" />
</video>
```

---

#### 8️⃣ 복합 변환 (v2.2 신규)

**리사이징 + 크롭 + 회전:**

```
?transform=width:1920,height:1080,crop:800:600:100:50,rotate:90
```

**포맷 변환 + 리사이징 + 플립:**

```
?transform=format:mp4,width:1280,height:720,flip:h
```

**썸네일 + 리사이징:**

```
?transform=thumbnail:5,width:1280
```

**사용 시나리오:**

```jsx
// 모바일용 비디오 최적화 (리사이징 + FPS)
<video controls>
  <source
    src={`/cdn/v1/video.mp4?transform=width:720,fps:30`}
    type="video/mp4"
  />
</video>

// 소셜 미디어용 완전 최적화
<video controls>
  <source
    src={`/cdn/v1/video.mp4?transform=width:1080,height:1080,crop:1080:1080,fps:30`}
    type="video/mp4"
  />
</video>
```

---

### ⚙️ 성능 및 제한사항

**메모리 효율성:**

- t3a.medium (2 vCPU, 4GB RAM) 인스턴스에서 안정적 처리
- 기본 변환 시 CPU 부하 +10-20% (허용 범위)

**대역폭 절감:**

- 리사이징 적용 시 50-70% 파일 크기 감소
- 예: 1080p → 720p: 약 60% 감소

**처리 우선순위:**

1. 썸네일/프리뷰 (최우선)
2. 포맷 변환
3. 기본 변환 (리사이징, 크롭, 플립, 회전, FPS)

**권장사항:**

- ✅ 모바일용은 720p 이하로 리사이징
- ✅ 복합 변환은 3-4개 필터 이내로 제한
- ❌ 고해상도(4K) 비디오는 리사이징 후 사용

---

#### 9️⃣ 복합 사용 (권장하지 않음)

썸네일과 프리뷰는 별도 요청으로 처리하는 것을 권장합니다:

```jsx
// ❌ 비권장: 복합 파라미터
?transform=format:mp4,thumbnail:true,preview:3

// ✅ 권장: 각각 별도 요청
const posterUrl = `/cdn/v1/video.mov?transform=thumbnail:5`;
const previewUrl = `/cdn/v1/video.mov?transform=preview:3`;
const fullVideoUrl = `/cdn/v1/video.mov?transform=format:mp4`;
```

---

### 🚫 제거된 기능 및 대안

| 제거된 기능     | v1.0 사용 예시                     | v2.2 대안                                         |
| --------------- | ---------------------------------- | ------------------------------------------------- |
| 해상도 조정     | `?transform=resolution:720p`       | ✅ `?transform=width:1280,height:720` (v2.2 추가) |
| 코덱 선택       | `?transform=codec:h265`            | 자동 최적화 (mp4=h264, webm=vp9)                  |
| FPS 조정        | `?transform=fps:30`                | ✅ `?transform=fps:30` (v2.2 추가)                |
| 비트레이트 조정 | `?transform=bitrate:5M`            | 자동 최적화                                       |
| 품질 세밀 조정  | `?transform=quality:85`            | 고정 품질 (CRF 23)                                |
| 시간 범위 편집  | `?transform=start:10,end:30`       | 클라이언트에서 처리                               |
| 크기 조정       | `?transform=width:1280,height:720` | ✅ `?transform=width:1280,height:720` (v2.2 복원) |

**고급 비디오 처리가 필요한 경우:**

- [AWS MediaConvert](https://aws.amazon.com/mediaconvert/)
- [Cloudinary Video](https://cloudinary.com/documentation/video_manipulation_and_delivery)
- [Mux](https://mux.com/)

---

## 🎵 Audio Transform

### 지원 포맷

```
✅ 완전 지원: mp3, wav, aac, ogg, flac, m4a, auto
⚠️ 인식만 가능: wma, opus (변환 불가)
```

### ✅ 현재 지원되는 파라미터

| 카테고리 | 파라미터     | 타입   | 값/범위                | 설명                      |
| -------- | ------------ | ------ | ---------------------- | ------------------------- |
| **코덱** | `bitrate`    | string | `128k`, `192k`, `320k` | 오디오 비트레이트         |
|          | `sampleRate` | number | 44100, 48000, 96000    | 샘플레이트 (Hz)           |
|          | `channels`   | number | 1, 2                   | 채널 (1=모노, 2=스테레오) |
| **출력** | `format`     | string | 위 지원 포맷 참고      | 출력 포맷                 |
|          | `quality`    | number | 1-100                  | 오디오 품질               |

### 🔮 향후 지원 예정 (Phase 5)

| 파라미터                   | 타입    | 설명               | 예상 Phase |
| -------------------------- | ------- | ------------------ | ---------- |
| `start`, `end`, `duration` | number  | 시간 제어 (클리핑) | Phase 5    |
| `normalize`                | boolean | 볼륨 정규화        | Phase 5    |
| `fade`                     | boolean | 페이드 인/아웃     | Phase 5    |

### ✅ 실제 사용 사례 (현재 지원)

#### 1️⃣ 고품질 무손실 변환

```
?transform=format:flac,sampleRate:96000,channels:2
```

**결과:** FLAC 무손실, 96kHz 스테레오

**사용 시나리오:**

```js
// 음악 스트리밍 서비스 - 프리미엄 품질
const audioUrl = isPremiumUser
  ? '/cdn/v1/track.flac?transform=format:flac,sampleRate:96000,channels:2'
  : '/cdn/v1/track.mp3?transform=format:mp3,bitrate:192k';
```

---

#### 2️⃣ 모바일 스트리밍 최적화

```
?transform=format:aac,bitrate:128k,sampleRate:44100,channels:2,quality:80
```

**결과:** AAC 128kbps, 모바일 친화적

**사용 시나리오:**

```jsx
// 모바일 오디오 플레이어
<audio controls>
  <source
    src="/cdn/v1/music.wav?transform=format:aac,bitrate:128k,sampleRate:44100,quality:80"
    type="audio/aac"
  />
</audio>
```

---

#### 3️⃣ 팟캐스트 압축

```
?transform=format:mp3,bitrate:192k,channels:2
```

**결과:** MP3 192kbps, 스테레오

---

#### 4️⃣ 보이스메모 압축

```
?transform=format:m4a,bitrate:64k,channels:1,sampleRate:22050
```

**결과:** 저용량 모노 M4A

**사용 시나리오:**

```js
// 음성 녹음 압축
const compressedUrl =
  '/cdn/v1/voice-memo.wav?transform=format:m4a,bitrate:64k,channels:1,sampleRate:22050';
```

---

#### 5️⃣ 웹 오디오 최적화

```
?transform=format:ogg,bitrate:96k,quality:70
```

**결과:** OGG Vorbis, 웹 브라우저 최적화

---

## 📝 Markdown Transform

### 지원 포맷

```
md, markdown, mdown, mkd, mkdn (모두 Markdown으로 인식)
```

**출력 포맷:**

```
html, json, auto
```

### 전체 파라미터 목록

| 카테고리       | 파라미터      | 타입    | 값/범위                     | 설명                                     |
| -------------- | ------------- | ------- | --------------------------- | ---------------------------------------- |
| **출력**       | `format`      | string  | `html`, `json`, `auto`      | 출력 포맷                                |
| **보안**       | `sanitize`    | boolean | -                           | XSS 방지를 위한 HTML 정제 (기본값: true) |
| **메타데이터** | `extractMeta` | boolean | -                           | Front-matter 메타데이터 추출             |
| **스타일**     | `theme`       | string  | `github`, `default`, `dark` | HTML 테마 적용                           |

### 실제 사용 사례

#### 1️⃣ Markdown → HTML 변환

```
?transform=format:html,sanitize
```

**결과:** XSS 방지가 적용된 HTML

**사용 시나리오:**

```jsx
// 블로그 포스트 렌더링
function BlogPost({ slug }) {
  const [html, setHtml] = useState('');

  useEffect(() => {
    fetch(`/cdn/v1/blog/${slug}.md?transform=format:html,sanitize`)
      .then((res) => res.text())
      .then(setHtml);
  }, [slug]);

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
```

---

#### 2️⃣ GitHub 스타일 테마 적용

```
?transform=format:html,theme:github,sanitize
```

**결과:** GitHub 스타일 HTML

---

#### 3️⃣ Front-matter 메타데이터 추출

```
?transform=extractMeta,format:json
```

**결과:** JSON 형태의 메타데이터

```json
{
  "metadata": {
    "title": "블로그 포스트 제목",
    "date": "2025-01-07",
    "author": "작성자명"
  },
  "hasContent": true,
  "contentLength": 1234
}
```

**사용 시나리오:**

```typescript
// 블로그 목록 생성
const posts = await Promise.all(
  postPaths.map(async (path) => {
    const { metadata } = await fetch(
      `/cdn/v1/blog/${path}?transform=extractMeta,format:json`,
    ).then((r) => r.json());
    return metadata;
  }),
);
```

---

#### 4️⃣ 다크 모드 마크다운

```
?transform=format:html,theme:dark
```

**결과:** 다크 테마 HTML

---

## 📄 Document Transform

### 지원 포맷

```
✅ 완전 지원 (PDF만): pdf → pdf, jpg, png, webp
⚠️ 인식만 가능: doc, docx, ppt, pptx, xls, xlsx, txt (변환 불가)
```

**⚠️ 중요:** 현재 PDF 문서만 완전히 지원됩니다. Office 문서(Word, PowerPoint, Excel)는 MIME 타입 인식만 가능하며 변환 기능은 구현되지 않았습니다.

### ✅ 현재 지원되는 파라미터 (PDF only)

| 카테고리   | 파라미터      | 타입           | 값/범위                             | 설명                                 |
| ---------- | ------------- | -------------- | ----------------------------------- | ------------------------------------ |
| **페이지** | `page`        | number         | 1+                                  | 특정 페이지 번호 추출                |
|            | `pageRange`   | string         | `1-5`, `2,4,6`                      | 페이지 범위 추출                     |
| **해상도** | `dpi`         | number         | 72, 150, 300                        | DPI (해상도)                         |
| **썸네일** | `thumbnail`   | boolean/number | -                                   | 썸네일 생성 (boolean 또는 너비 픽셀) |
| **변환**   | `toImage`     | string         | `png`, `jpg`, `jpeg`, `webp`        | 이미지로 변환                        |
|            | `rotate`      | number         | 90, 180, 270                        | 페이지 회전 (도 단위)                |
|            | `scale`       | number         | 0.5-2.0                             | 이미지 스케일 배율                   |
| **텍스트** | `extractText` | boolean        | -                                   | PDF 텍스트 추출 (JSON)               |
|            | `extractMeta` | boolean        | -                                   | PDF 메타데이터 추출 (JSON)           |
| **출력**   | `format`      | string         | `pdf`, `jpg`, `png`, `webp`, `auto` | 출력 포맷                            |
|            | `quality`     | number         | 1-100                               | 이미지 품질 (toImage 사용 시)        |

### 실제 사용 사례

#### 1️⃣ PDF 첫 페이지 미리보기

```
?transform=page:1,format:webp,dpi:150,w:800,quality:85
```

**결과:** 첫 페이지만 WebP 이미지로 변환

**사용 시나리오:**

```jsx
// 문서 목록에서 미리보기 표시
<Card>
  <img
    src={`/cdn/v1/docs/${docId}.pdf?transform=page:1,format:webp,dpi:150,w:800,quality:85`}
    alt="문서 미리보기"
  />
  <CardTitle>{doc.title}</CardTitle>
</Card>
```

---

#### 2️⃣ 고해상도 인쇄용 이미지 추출

```
?transform=page:3,format:png,dpi:300
```

**결과:** 3페이지, 300 DPI PNG

**사용 시나리오:**

```js
// 인쇄 다이얼로그
const printUrl = `/cdn/v1/report.pdf?transform=page:${selectedPage},format:png,dpi:300`;
window.print(printUrl);
```

---

#### 3️⃣ 여러 페이지 썸네일

```
?transform=pageRange:1-5,format:jpg,dpi:72,w:200,quality:75
```

**결과:** 1~5페이지 저해상도 썸네일

**사용 시나리오:**

```jsx
// PDF 뷰어 사이드바
{
  pages.map((pageNum) => (
    <Thumbnail key={pageNum}>
      <img
        src={`/cdn/v1/doc.pdf?transform=page:${pageNum},format:jpg,dpi:72,w:200,quality:75`}
      />
    </Thumbnail>
  ));
}
```

---

#### 4️⃣ 특정 페이지만 추출 후 PDF로 저장

```
?transform=pageRange:5,10,15,format:pdf
```

**결과:** 5, 10, 15페이지만 포함된 새 PDF

---

#### 5️⃣ 저용량 웹 미리보기

```
?transform=page:1,format:webp,dpi:96,w:600,quality:70,thumbnail:true
```

**결과:** 웹 최적화된 첫 페이지 썸네일

---

#### 6️⃣ PDF 텍스트 추출 (검색 인덱싱)

```
?transform=extractText,format:json
```

**결과:** JSON 형태의 추출된 텍스트

```json
{
  "text": "추출된 PDF 전체 텍스트...",
  "numPages": 10
}
```

**사용 시나리오:**

```typescript
// PDF 문서 검색 인덱싱
async function indexPDF(docPath: string) {
  const { text, numPages } = await fetch(
    `/cdn/v1/docs/${docPath}?transform=extractText,format:json`,
  ).then((r) => r.json());

  await searchIndex.add({
    path: docPath,
    content: text,
    pages: numPages,
  });
}
```

---

#### 7️⃣ PDF 메타데이터 추출

```
?transform=extractMeta,format:json
```

**결과:** JSON 형태의 메타데이터

```json
{
  "title": "문서 제목",
  "author": "작성자",
  "subject": "주제",
  "keywords": "키워드",
  "creator": "생성 프로그램",
  "creationDate": "2025-01-07T00:00:00.000Z",
  "numPages": 25
}
```

**사용 시나리오:**

```jsx
// 문서 정보 표시
function DocumentInfo({ docPath }) {
  const [meta, setMeta] = useState(null);

  useEffect(() => {
    fetch(`/cdn/v1/docs/${docPath}?transform=extractMeta,format:json`)
      .then((res) => res.json())
      .then(setMeta);
  }, [docPath]);

  return (
    <dl>
      <dt>제목</dt>
      <dd>{meta?.title}</dd>
      <dt>작성자</dt>
      <dd>{meta?.author}</dd>
      <dt>페이지 수</dt>
      <dd>{meta?.numPages}</dd>
    </dl>
  );
}
```

---

#### 8️⃣ PDF 페이지 회전

```
?transform=page:1,rotate:90,format:png,quality:90
```

**결과:** 90도 회전된 첫 페이지 PNG 이미지

**사용 시나리오:**

```jsx
// 회전 가능한 PDF 뷰어
function RotatablePDFViewer({ docPath, pageNum }) {
  const [rotation, setRotation] = useState(0);

  return (
    <div>
      <img
        src={`/cdn/v1/docs/${docPath}?transform=page:${pageNum},rotate:${rotation},format:png,quality:90`}
        alt={`Page ${pageNum}`}
      />
      <button onClick={() => setRotation((r) => (r + 90) % 360)}>회전</button>
    </div>
  );
}
```

---

#### 9️⃣ PDF 이미지 스케일 조정

```
?transform=page:1,toImage:png,scale:1.5,quality:90
```

**결과:** 1.5배 확대된 PNG 이미지

**사용 시나리오:**

```typescript
// 줌 기능이 있는 PDF 뷰어
function ZoomablePDFViewer({ docPath, pageNum }) {
  const [zoom, setZoom] = useState(1.0);

  return (
    <>
      <img
        src={`/cdn/v1/docs/${docPath}?transform=page:${pageNum},toImage:png,scale:${zoom},quality:90`}
      />
      <input
        type="range"
        min="0.5"
        max="2.0"
        step="0.1"
        value={zoom}
        onChange={(e) => setZoom(parseFloat(e.target.value))}
      />
    </>
  );
}
```

---

#### 🔟 고품질 이미지 변환

```
?transform=page:1,toImage:webp,dpi:300,quality:95
```

**결과:** 300 DPI, 95% 품질의 고해상도 WebP 이미지

**사용 시나리오:**

```jsx
// 인쇄용 고품질 이미지
function PrintQualityExport({ docPath, pageNum }) {
  const exportHighQuality = () => {
    const url = `/cdn/v1/docs/${docPath}?transform=page:${pageNum},toImage:webp,dpi:300,quality:95`;
    window.open(url, '_blank');
  };

  return <button onClick={exportHighQuality}>고해상도 이미지 내보내기</button>;
}
```

---

## 🔤 Font Transform

### 지원 포맷

```
✅ 완전 지원: woff, woff2, ttf, otf (서브셋팅과 함께)
⚠️ auto 처리: eot → woff2로 자동 변환
```

**⚠️ 중요한 제약사항:**

- **subset-font 라이브러리 제약으로 서브셋팅 없는 순수 포맷 변환이 불가능합니다**
- 포맷 변환 시 반드시 `subset` 또는 `unicodeRange` 파라미터를 함께 사용해야 합니다
- 서브셋팅 없이 포맷만 변환 요청 시 원본을 그대로 반환합니다

### ✅ 현재 지원되는 파라미터

| 카테고리   | 파라미터       | 타입    | 값/범위                                      | 설명                         |
| ---------- | -------------- | ------- | -------------------------------------------- | ---------------------------- |
| **서브셋** | `subset`       | string  | `latin`, `korean`, `japanese`                | 문자 서브셋                  |
|            | `unicodeRange` | string  | `U+0000-00FF`                                | 유니코드 범위                |
| **최적화** | `optimize`     | boolean | -                                            | 폰트 최적화                  |
|            | `toWoff2`      | boolean | -                                            | WOFF2로 변환 (서브셋팅 필요) |
| **출력**   | `format`       | string  | `woff`, `woff2`, `ttf`, `otf`, `eot`, `auto` | 출력 포맷 (서브셋팅 필요)    |

### 실제 사용 사례

#### 1️⃣ 웹폰트 최적화 (영문만)

```
?transform=format:woff2,subset:latin,optimize
```

**결과:** WOFF2, 라틴 문자만, 최적화

**사용 시나리오:**

```css
/* 웹폰트 로딩 최적화 */
@font-face {
  font-family: 'CustomFont';
  src: url('/cdn/v1/fonts/custom.ttf?transform=format:woff2,subset:latin,optimize')
    format('woff2');
  font-display: swap;
}
```

---

#### 2️⃣ 한글 웹폰트 서브셋

```
?transform=format:woff2,subset:korean,optimize
```

**결과:** WOFF2, 한글 서브셋

**사용 시나리오:**

```tsx
// Next.js 폰트 최적화
const notoSansKR = localFont({
  src: '/cdn/v1/fonts/NotoSansKR.otf?transform=format:woff2,subset:korean,optimize',
  display: 'swap',
});
```

---

#### 3️⃣ 특정 유니코드 범위만 추출

```
?transform=format:woff2,unicodeRange:U+AC00-D7A3,optimize
```

**결과:** 한글 완성형 범위만 포함

**사용 시나리오:**

```css
/* 한글 전용 폰트 */
@font-face {
  font-family: 'HangulOnly';
  src: url('/cdn/v1/fonts/font.ttf?transform=format:woff2,unicodeRange:U+AC00-D7A3,optimize')
    format('woff2');
  unicode-range: U+AC00-D7A3;
}
```

---

#### 4️⃣ 레거시 브라우저 지원

```
?transform=format:eot
```

**결과:** EOT 포맷 (IE 지원)

**사용 시나리오:**

```css
/* IE 지원 */
@font-face {
  font-family: 'CustomFont';
  src: url('/cdn/v1/fonts/font.ttf?transform=format:eot');
  src:
    url('/cdn/v1/fonts/font.ttf?transform=format:woff2') format('woff2'),
    url('/cdn/v1/fonts/font.ttf?transform=format:woff') format('woff');
}
```

---

#### 5️⃣ 숫자만 포함 (대시보드용)

```
?transform=format:woff2,unicodeRange:U+0030-0039,optimize
```

**결과:** 숫자(0-9)만 포함, 초경량

---

## 파라미터 형식 규칙

### ✅ 올바른 형식

```
✅ ?transform=w:800,h:600
✅ ?transform=format:webp,quality:85
✅ ?transform=grayscale,blur:10
✅ ?transform=w:800,h:600,fit:cover,format:webp,quality:85,dpr:2
```

### ❌ 잘못된 형식

```
❌ ?transform=w=800,h=600          (= 대신 : 사용)
❌ ?transform=w:800&h:600          (& 대신 , 사용)
❌ ?transform=width:800,height:600 (약어 사용 권장)
❌ ?w=800&h=600                    (transform 파라미터 내에 포함)
```

---

## 📊 파라미터 우선순위 & 조합 규칙

### Image: 크기 조정 우선순위

```
1. extract (영역 추출)
2. width + height + fit (리사이즈)
3. aspectRatio + cropMode (종횡비 크롭)
4. dpr (해상도 배율)
```

**예시:**

```
?transform=extract:0-0-500-500,w:200,h:200,dpr:2
→ 결과: 500×500 추출 후 → 200×200 리사이즈 → 400×400 최종 (DPR 2)
```

### Video: 시간 제어 우선순위

```
start + end 조합 또는 start + duration
```

**예시:**

```
✅ ?transform=start:10,end:30    (10초~30초)
✅ ?transform=start:10,duration:20 (10초부터 20초 길이)
❌ ?transform=end:30,duration:20   (start 없이 사용 불가)
```

---

## 🚀 성능 최적화 권장사항

### 1. 포맷 선택 가이드

| 용도        | 권장 포맷      | 이유                            |
| ----------- | -------------- | ------------------------------- |
| 웹 이미지   | `webp`, `avif` | 압축률 우수, 모던 브라우저 지원 |
| 투명도 필요 | `png`, `webp`  | 알파 채널 지원                  |
| 애니메이션  | `gif`, `webp`  | 애니메이션 지원                 |
| 고품질 보존 | `tiff`, `png`  | 무손실 압축                     |

### 2. Quality 설정 가이드

| 용도    | Quality | 비고           |
| ------- | ------- | -------------- |
| 썸네일  | 60-70   | 저용량 우선    |
| 일반 웹 | 75-85   | 품질/용량 균형 |
| 고품질  | 90-95   | 디테일 중요    |
| 무손실  | 100     | 원본 보존 필요 |

### 3. DPR 사용 전략

```tsx
// srcSet을 활용한 반응형 이미지
<img
  srcSet="
    /cdn/v1/img.jpg?transform=w:400,dpr:1,format:webp 1x,
    /cdn/v1/img.jpg?transform=w:400,dpr:2,format:webp 2x,
    /cdn/v1/img.jpg?transform=w:400,dpr:3,format:webp 3x
  "
  src="/cdn/v1/img.jpg?transform=w:400,format:webp"
  alt="반응형 이미지"
/>
```

---

## 🎬 Lottie Transform

### 지원 포맷

**입력 포맷:**

```
lottie (JSON)
```

**출력 포맷:**

```
lottie, png, jpg, gif, mp4, webm, auto
```

### 전체 파라미터 목록

| 카테고리       | 파라미터      | 타입           | 값/범위                                              | 설명                                                     |
| -------------- | ------------- | -------------- | ---------------------------------------------------- | -------------------------------------------------------- |
| **크기**       | `w`, `width`  | number         | 1+                                                   | 너비 (픽셀)                                              |
|                | `h`, `height` | number         | 1+                                                   | 높이 (픽셀)                                              |
|                | `dpr`         | number         | 1.0-4.0                                              | Device Pixel Ratio (렌더링 시에만 사용)                  |
| **애니메이션** | `speed`       | number         | 0.5-2.0                                              | 재생 속도 배율 (기본값: 1.0)                             |
|                | `loop`        | boolean        | -                                                    | 반복 재생 활성화                                         |
|                | `autoplay`    | boolean        | -                                                    | 자동 재생 활성화                                         |
| **프레임**     | `start`       | number         | 0+                                                   | 시작 프레임 번호                                         |
|                | `end`         | number         | 0+                                                   | 종료 프레임 번호                                         |
| **시각**       | `background`  | string         | hex (3자리 또는 6자리)                               | 배경색 (예: `FFFFFF`, `FF0000`)                          |
| **썸네일**     | `thumbnail`   | boolean/number | -                                                    | 정적 이미지 생성 (boolean=첫 프레임, number=특정 프레임) |
| **출력**       | `format`      | string         | `lottie`, `png`, `jpg`, `gif`, `mp4`, `webm`, `auto` | 출력 포맷                                                |
|                | `quality`     | number         | 1-100                                                | 품질 (렌더링 시에만 사용)                                |

### 실제 사용 사례

#### 1️⃣ 기본 JSON 최적화 (크기 조정)

```
?transform=w:400,h:400
```

**결과:** 400×400 크기로 Lottie JSON 수정

**사용 시나리오:**

```jsx
// React - Lottie 애니메이션 크기 조정
import Lottie from 'lottie-react';

<Lottie
  animationData={'/cdn/v1/anim/loading.json?transform=w:400,h:400'}
  loop
  autoplay
/>;
```

---

#### 2️⃣ 애니메이션 속도 제어

```
?transform=speed:1.5
```

**결과:** 1.5배 빠른 재생

**사용 시나리오:**

```html
<!-- 빠른 로딩 애니메이션 -->
<lottie-player
  src="/cdn/v1/anim/spinner.json?transform=speed:1.5"
  autoplay
  loop
/>
```

---

#### 3️⃣ 프레임 범위 지정 (특정 구간만 재생)

```
?transform=start:30,end:90
```

**결과:** 30~90 프레임만 포함된 애니메이션

**사용 시나리오:**

```jsx
// 애니메이션 일부만 추출
const partialAnim = '/cdn/v1/anim/full.json?transform=start:30,end:90,loop';
```

---

#### 4️⃣ 배경색 추가

```
?transform=background:FF0000,w:600,h:600
```

**결과:** 빨간 배경이 추가된 600×600 애니메이션

**사용 시나리오:**

```tsx
// 다크 모드 애니메이션
const bgColor = isDarkMode ? '000000' : 'FFFFFF';
<Lottie
  src={`/cdn/v1/anim/icon.json?transform=background:${bgColor},w:200,h:200`}
/>;
```

---

#### 5️⃣ PNG 썸네일 추출 (첫 프레임)

```
?transform=format:png,thumbnail,w:800,h:600,quality:90
```

**결과:** 첫 프레임의 800×600 PNG 이미지

**사용 시나리오:**

```html
<!-- Open Graph 메타 태그 -->
<meta
  property="og:image"
  content="/cdn/v1/anim/hero.json?transform=format:png,thumbnail,w:1200,h:630,quality:85"
/>
```

---

#### 6️⃣ PNG 썸네일 추출 (특정 프레임)

```
?transform=format:png,thumbnail:60,w:400,h:400,quality:85
```

**결과:** 60번째 프레임의 400×400 PNG 이미지

**사용 시나리오:**

```jsx
// 애니메이션 미리보기 생성
const preview = `/cdn/v1/anim/demo.json?transform=format:png,thumbnail:60,w:400,h:400,quality:85`;
```

---

#### 7️⃣ GIF 애니메이션 변환

```
?transform=format:gif,w:300,h:300,quality:80
```

**결과:** 300×300 GIF 애니메이션 (전체 애니메이션)

**사용 시나리오:**

```html
<!-- 레거시 환경에서 사용 -->
<img
  src="/cdn/v1/anim/loader.json?transform=format:gif,w:100,h:100,quality:75"
  alt="로딩 중"
/>
```

---

#### 8️⃣ MP4 비디오 변환

```
?transform=format:mp4,w:800,h:800,quality:90,background:FFFFFF
```

**결과:** 흰 배경의 800×800 MP4 비디오

**사용 시나리오:**

```html
<!-- 비디오 태그로 재생 -->
<video autoplay loop muted playsinline>
  <source
    src="/cdn/v1/anim/splash.json?transform=format:mp4,w:800,h:800,quality:90"
    type="video/mp4"
  />
</video>
```

---

#### 9️⃣ 루프 비활성화 + 속도 조정

```
?transform=speed:0.8,start:0,end:120
```

**결과:** 0.8배 느린 속도, 0~120 프레임, 루프 없음

**사용 시나리오:**

```jsx
// 일회성 애니메이션 (예: 성공 체크마크)
<Lottie
  src="/cdn/v1/anim/success.json?transform=speed:0.8,start:0,end:120"
  loop={false}
  autoplay
/>
```

---

#### 🔟 모바일 최적화 (크기 + DPR)

```
?transform=w:200,h:200,dpr:2,format:png,quality:80
```

**결과:** 400×400 고해상도 PNG (화면에는 200×200 표시)

**사용 시나리오:**

```jsx
// Retina 디스플레이 최적화
<img
  src="/cdn/v1/anim/icon.json?transform=w:200,h:200,dpr:2,format:png,thumbnail,quality:80"
  style={{ width: '200px', height: '200px' }}
  alt="아이콘"
/>
```

---

### 파라미터 형식 규칙

#### ✅ 올바른 형식

```
✅ ?transform=w:400,h:400
✅ ?transform=format:png,thumbnail,quality:85
✅ ?transform=speed:1.5,loop,background:FF0000
✅ ?transform=start:30,end:90,w:600,h:600
```

#### ❌ 잘못된 형식

```
❌ ?transform=width=400,height=400      (= 대신 : 사용)
❌ ?transform=w:400&h:400               (& 대신 , 사용)
❌ ?transform=background:#FF0000        (# 제외, 16진수만)
❌ ?transform=thumbnail:true            (boolean은 값 없이 키만)
```

#### ⚠️ 주요 제약사항

**1. 배경색 포맷:**

```
✅ background:FFFFFF  (6자리 hex)
✅ background:FFF     (3자리 hex)
❌ background:#FFFFFF (# 포함 불가)
❌ background:white   (키워드 불가)
```

**2. Thumbnail 파라미터:**

```
✅ thumbnail          (첫 프레임)
✅ thumbnail:60       (60번째 프레임)
❌ thumbnail:true     (boolean 값 명시 불가)
```

**3. Format별 동작:**

```
format:lottie  → JSON 수정 후 반환 (기본값)
format:png     → 정적 이미지 (thumbnail 파라미터 필요)
format:jpg     → 정적 이미지 (thumbnail 파라미터 필요)
format:gif     → 전체 애니메이션 GIF
format:mp4     → 전체 애니메이션 MP4
format:webm    → 전체 애니메이션 WebM
```

---

### 🎯 사용 팁

**1. JSON 크기 최적화:**

```
?transform=w:400,h:400
```

→ Lottie JSON의 w, h 필드만 수정하여 반환 (파일 크기 변화 없음)

**2. 애니메이션 → 정적 이미지:**

```
?transform=format:png,thumbnail:30,w:800,h:600,quality:90
```

→ 30번째 프레임을 800×600 PNG로 추출

**3. 애니메이션 속도 조절:**

```
?transform=speed:2.0
```

→ Lottie JSON의 fr (frame rate) 필드를 2배로 수정

**4. 특정 구간만 사용:**

```
?transform=start:0,end:60
```

→ Lottie JSON의 ip (in point), op (out point) 필드 수정

---

## 🎨 Model Transform

### 지원 포맷

**입력 포맷:**

```
gltf, glb, obj, mtl
```

**출력 포맷:**

```
gltf, glb, obj, usdz, auto
```

### 전체 파라미터 목록

**⚠️ 중요:** 현재 Model Transform은 파라미터 파싱만 구현되어 있으며, 실제 변환 로직은 구현 예정입니다.

| 카테고리   | 파라미터          | 타입           | 값/범위                                                  | 상태 | 설명                            |
| ---------- | ----------------- | -------------- | -------------------------------------------------------- | ---- | ------------------------------- |
| **포맷**   | `format`          | string         | `gltf`, `glb`, `obj`, `usdz`, `auto`                     | 🚧   | 출력 포맷                       |
| **최적화** | `optimize`        | boolean        | -                                                        | 🚧   | 메쉬 최적화 활성화              |
|            | `compress`        | boolean        | -                                                        | 🚧   | Draco 압축 활성화 (GLTF/GLB만)  |
|            | `quality`         | number         | 1-100                                                    | 🚧   | 압축 품질                       |
|            | `decimation`      | number         | 0.0-1.0                                                  | 🚧   | 폴리곤 감소율 (1.0 = 원본 유지) |
| **텍스처** | `textureSize`     | number         | 1+                                                       | 🚧   | 텍스처 최대 크기 (픽셀)         |
|            | `textureFormat`   | string         | `png`, `jpg`, `webp`, `basis`, `ktx2`                    | 🚧   | 텍스처 포맷                     |
|            | `textureQuality`  | number         | 1-100                                                    | 🚧   | 텍스처 품질                     |
| **변환**   | `scale`           | number         | 0.0+                                                     | 🚧   | 스케일 배율                     |
|            | `center`          | boolean        | -                                                        | 🚧   | 모델을 원점 중심으로 정렬       |
|            | `animations`      | boolean        | -                                                        | 🚧   | 애니메이션 포함 여부            |
|            | `materialsOnly`   | boolean        | -                                                        | 🚧   | 머티리얼만 추출 (MTL 파일)      |
| **썸네일** | `thumbnail`       | boolean/number | -                                                        | 🚧   | 썸네일 생성 (크기 지정 가능)    |
|            | `cameraAngle`     | string         | `front`, `back`, `left`, `right`, `top`, `bottom`, `iso` | 🚧   | 카메라 앵글                     |
|            | `backgroundColor` | string         | hex color or `transparent`                               | 🚧   | 배경색                          |

### 사용 사례 (구현 예정)

**⚠️ 아래 사용 사례들은 구현 예정인 기능들입니다.** 파라미터 파싱은 완료되었으나, 실제 변환 로직은 개발 중입니다.

#### 🚧 1️⃣ GLB를 GLTF로 변환 + 최적화

```
?transform=format:gltf,optimize,compress,quality:90
```

**예상 결과:** 최적화된 GLTF 파일 (Draco 압축 적용)

**예상 사용 시나리오:**

```html
<!-- Three.js에서 로드 -->
<script>
  const loader = new GLTFLoader();
  loader.load(
    '/cdn/v1/model/car.glb?transform=format:gltf,optimize,compress,quality:90',
    (gltf) => {
      scene.add(gltf.scene);
    },
  );
</script>
```

---

#### 🚧 2️⃣ OBJ를 GLB로 변환 + 텍스처 최적화

```
?transform=format:glb,textureSize:1024,textureFormat:webp,textureQuality:85
```

**예상 결과:** 최적화된 GLB 파일 (WebP 텍스처, 최대 1024px)

**예상 사용 시나리오:**

```javascript
// 웹용 경량 3D 모델
const modelUrl =
  '/cdn/v1/model/product.obj?transform=format:glb,textureSize:1024,textureFormat:webp,textureQuality:85';
```

---

#### 🚧 3️⃣ 폴리곤 감소 + 중심 정렬

```
?transform=decimation:0.5,center,optimize
```

**예상 결과:** 폴리곤 50% 감소, 중심 정렬된 모델

**예상 사용 시나리오:**

```javascript
// 모바일용 경량 모델
const mobileModel =
  '/cdn/v1/model/scene.glb?transform=decimation:0.5,center,optimize';
```

---

#### 🚧 4️⃣ 스케일 조정 + 포맷 변환

```
?transform=format:usdz,scale:2.0
```

**예상 결과:** 2배 확대된 USDZ 파일 (Apple AR Quick Look용)

**예상 사용 시나리오:**

```html
<!-- iOS Safari AR Quick Look -->
<a href="/cdn/v1/model/furniture.glb?transform=format:usdz,scale:2.0" rel="ar">
  <img src="ar-icon.png" />
</a>
```

---

#### 🚧 5️⃣ 썸네일 생성

```
?transform=thumbnail:512,cameraAngle:iso,backgroundColor:#FFFFFF
```

**예상 결과:** 512px 정사각형 PNG 썸네일 (등각 투영, 흰 배경)

**예상 사용 시나리오:**

```jsx
// 3D 모델 미리보기 카드
<Card>
  <img
    src="/cdn/v1/model/product.glb?transform=thumbnail:512,cameraAngle:iso,backgroundColor:#FFFFFF"
    alt="3D 모델 미리보기"
  />
  <CardTitle>제품명</CardTitle>
</Card>
```

---

### 구현 상태

| 기능              | 상태 | 설명                              |
| ----------------- | ---- | --------------------------------- |
| **파라미터 파싱** | ✅   | 모든 Transform 파라미터 파싱 완료 |
| **포맷 변환**     | 🚧   | GLB ↔ GLTF, OBJ → GLTF 지원 예정 |
| **메쉬 최적화**   | 🚧   | 폴리곤 감소, 버텍스 병합 예정     |
| **압축**          | 🚧   | Draco 압축 예정                   |
| **텍스처 최적화** | 🚧   | 리사이징, 포맷 변환 예정          |
| **썸네일 생성**   | 🚧   | 렌더링 기반 썸네일 생성 예정      |

**구현 계획:**

- Phase 1: 기본 포맷 변환 (GLB ↔ GLTF)
- Phase 2: 텍스처 최적화 및 압축
- Phase 3: 메쉬 최적화 및 Draco 압축
- Phase 4: 썸네일 생성 (Three.js 기반 렌더링)

---

## 📞 문의 및 지원

- **문서 버전:** v1.1.0
- **최종 업데이트:** 2025-01-07
- **작성자:** Snapkit CDN Team

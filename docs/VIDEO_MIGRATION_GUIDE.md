# Video Transform Migration Guide (v1 → v2)

> **대상:** Snapkit Video Transform API를 사용하는 기존 사용자
>
> **변경 버전:** v2.0 (2025-01)
>
> **변경 유형:** 🚨 **Breaking Changes** - API 호환성 깨짐

## 🎯 변경 사항 요약

Video Transform이 **DEEP → SHALLOW**로 변경되어 많은 파라미터가 제거되었습니다.

### 제거된 파라미터 (11개)

| 파라미터                   | v1 사용 예시                       | v2 상태                      |
| -------------------------- | ---------------------------------- | ---------------------------- |
| `resolution`               | `?transform=resolution:720p`       | ❌ 제거                      |
| `width`, `height`          | `?transform=width:1280,height:720` | ❌ 제거                      |
| `codec`                    | `?transform=codec:h265`            | ❌ 제거                      |
| `fps`                      | `?transform=fps:30`                | ❌ 제거                      |
| `quality`                  | `?transform=quality:80`            | ❌ 제거                      |
| `bitrate`                  | `?transform=bitrate:5M`            | ❌ 제거                      |
| `start`, `end`, `duration` | `?transform=start:10,end:30`       | ❌ 제거                      |
| `thumbnailTime`            | `?transform=thumbnailTime:5`       | ❌ 제거 (thumbnail으로 통합) |

### 유지된 파라미터 (3개)

| 파라미터    | v1                 | v2                        | 변경사항      |
| ----------- | ------------------ | ------------------------- | ------------- |
| `format`    | ✅ 7개 포맷 지원   | ✅ 2개 포맷만 (mp4, webm) | 포맷 제한     |
| `thumbnail` | ✅ boolean\|number | ✅ boolean\|number        | 동일          |
| `preview`   | ❌ 없음            | ✅ boolean\|number        | **신규 추가** |

---

## 📋 마이그레이션 체크리스트

### Step 1: 현재 사용 중인 파라미터 확인

코드베이스에서 Video Transform API 사용을 검색합니다:

```bash
# 프로젝트 전체에서 video transform 검색
grep -r "transform=" . | grep "video"
grep -r "resolution:" .
grep -r "quality:" . | grep "video"
```

### Step 2: 제거된 파라미터 식별

다음 파라미터를 사용 중이라면 마이그레이션 필요:

- ✅ `resolution`, `width`, `height`
- ✅ `codec`, `fps`
- ✅ `quality`, `bitrate`
- ✅ `start`, `end`, `duration`

### Step 3: 대안 구현

각 제거된 기능에 대한 대안을 선택합니다 (아래 섹션 참고).

### Step 4: 코드 수정 및 테스트

변경된 URL로 업데이트하고 동작 확인합니다.

---

## 🔄 파라미터별 마이그레이션 가이드

### 1. 해상도 조정 (`resolution`, `width`, `height`)

#### v1 (DEEP)

```typescript
// 해상도 프리셋
const videoUrl = `/cdn/v1/video.mp4?transform=resolution:720p`;

// 커스텀 크기
const videoUrl = `/cdn/v1/video.mp4?transform=width:1280,height:720`;
```

#### v2 (SHALLOW) - 대안

**Option A: 원본 사용 (권장)**

```typescript
// 원본 크기 그대로 사용
const videoUrl = `/cdn/v1/video.mp4`;
```

**Option B: 업로드 시 처리**

```typescript
// 업로드 전에 FFmpeg로 리사이징
// 또는 별도 비디오 처리 서비스 사용
```

**Option C: 클라이언트 CSS**

```css
/* CSS로 표시 크기 조정 */
video {
  width: 100%;
  max-width: 1280px;
  height: auto;
}
```

---

### 2. 코덱 선택 (`codec`)

#### v1 (DEEP)

```typescript
const videoUrl = `/cdn/v1/video.mp4?transform=codec:h265`;
```

#### v2 (SHALLOW) - 대안

**자동 선택 (권장)**

```typescript
// mp4 → h264 (자동)
const mp4Url = `/cdn/v1/video.mov?transform=format:mp4`;

// webm → vp9 (자동)
const webmUrl = `/cdn/v1/video.mov?transform=format:webm`;
```

**고급 코덱 필요 시:**

- AWS MediaConvert 사용
- Cloudinary Video API 사용

---

### 3. FPS 조정 (`fps`)

#### v1 (DEEP)

```typescript
const videoUrl = `/cdn/v1/video.mp4?transform=fps:30`;
```

#### v2 (SHALLOW) - 대안

**원본 fps 유지 (권장)**

```typescript
// 원본 fps 그대로 사용
const videoUrl = `/cdn/v1/video.mp4`;
```

**fps 조정 필요 시:**

- 업로드 전 FFmpeg로 처리
- AWS MediaConvert 사용

---

### 4. 품질 세밀 조정 (`quality`, `bitrate`)

#### v1 (DEEP)

```typescript
// 품질 지정
const videoUrl = `/cdn/v1/video.mp4?transform=quality:85`;

// 비트레이트 지정
const videoUrl = `/cdn/v1/video.mp4?transform=bitrate:5M`;
```

#### v2 (SHALLOW) - 대안

**고정 품질 사용 (권장)**

```typescript
// CRF 23 고정 (양호한 품질)
const videoUrl = `/cdn/v1/video.mp4?transform=format:mp4`;
```

**고품질/저품질 필요 시:**

- 업로드 전 별도 처리
- AWS MediaConvert로 다중 품질 생성

---

### 5. 시간 범위 편집 (`start`, `end`, `duration`)

#### v1 (DEEP)

```typescript
// 10초~30초 구간만 추출
const videoUrl = `/cdn/v1/video.mp4?transform=start:10,end:30`;
```

#### v2 (SHALLOW) - 대안

**Option A: 클라이언트 JS (권장)**

```javascript
// HTML5 Video API로 재생 범위 제어
const video = document.querySelector('video');

video.addEventListener('loadedmetadata', () => {
  video.currentTime = 10; // 시작 시점
});

video.addEventListener('timeupdate', () => {
  if (video.currentTime >= 30) {
    video.pause(); // 종료 시점
  }
});
```

**Option B: 서버 사이드 처리**

```typescript
// 업로드 전 FFmpeg로 클리핑
// ffmpeg -i input.mp4 -ss 10 -to 30 -c copy output.mp4
```

---

### 6. 썸네일 시간 (`thumbnailTime`)

#### v1 (DEEP)

```typescript
const thumbnailUrl = `/cdn/v1/video.mp4?transform=thumbnailTime:5`;
```

#### v2 (SHALLOW) - 변경

**`thumbnail` 파라미터로 통합**

```typescript
// 동일한 기능, 파라미터명만 변경
const thumbnailUrl = `/cdn/v1/video.mp4?transform=thumbnail:5`;
```

---

## 🆕 신규 기능: 애니메이션 프리뷰

v2에서 추가된 `preview` 파라미터로 hover 효과용 짧은 프리뷰를 생성할 수 있습니다.

### 사용 예시

```typescript
// 기본 3초 프리뷰
const previewUrl = `/cdn/v1/video.mp4?transform=preview:true`;

// 5초 프리뷰
const previewUrl = `/cdn/v1/video.mp4?transform=preview:5`;
```

### React 컴포넌트 예시

```tsx
function VideoCard({ videoPath }: { videoPath: string }) {
  const [isHovering, setIsHovering] = useState(false);

  return (
    <div
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {isHovering ? (
        <video autoPlay muted loop>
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

## 📊 마이그레이션 시나리오별 가이드

### 시나리오 1: 반응형 비디오 (해상도별 제공)

#### v1 코드

```jsx
<video controls>
  <source
    src="/cdn/v1/video.mp4?transform=resolution:1080p"
    media="(min-width: 1200px)"
    type="video/mp4"
  />
  <source
    src="/cdn/v1/video.mp4?transform=resolution:720p"
    media="(min-width: 768px)"
    type="video/mp4"
  />
  <source src="/cdn/v1/video.mp4?transform=resolution:480p" type="video/mp4" />
</video>
```

#### v2 마이그레이션

**Option A: 원본 사용 (간단)**

```jsx
<video controls>
  <source src="/cdn/v1/video.mp4" type="video/mp4" />
</video>
```

**Option B: 업로드 시 다중 해상도 생성**

```typescript
// 업로드 워크플로우에서 생성
// video-1080p.mp4, video-720p.mp4, video-480p.mp4

<video controls>
  <source src="/cdn/v1/video-1080p.mp4" media="(min-width: 1200px)" />
  <source src="/cdn/v1/video-720p.mp4" media="(min-width: 768px)" />
  <source src="/cdn/v1/video-480p.mp4" />
</video>
```

---

### 시나리오 2: 저용량 자동재생 배경 비디오

#### v1 코드

```jsx
<video autoPlay muted loop playsInline>
  <source
    src="/cdn/v1/bg-video.mp4?transform=resolution:360p,bitrate:500k,quality:60"
    type="video/mp4"
  />
</video>
```

#### v2 마이그레이션

**Option A: 프리뷰 사용 (권장)**

```jsx
<video autoPlay muted loop playsInline>
  <source src="/cdn/v1/bg-video.mp4?transform=preview:10" type="video/mp4" />
</video>
```

**Option B: 별도 저용량 버전 준비**

```jsx
<video autoPlay muted loop playsInline>
  <source src="/cdn/v1/bg-video-low.mp4" type="video/mp4" />
</video>
```

---

### 시나리오 3: 비디오 썸네일 갤러리

#### v1 코드

```jsx
{
  videos.map((video) => (
    <img
      key={video.id}
      src={`/cdn/v1/${video.path}?transform=thumbnailTime:5,quality:80`}
      alt={video.title}
    />
  ));
}
```

#### v2 마이그레이션

```jsx
{
  videos.map((video) => (
    <img
      key={video.id}
      src={`/cdn/v1/${video.path}?transform=thumbnail:5`}
      alt={video.title}
    />
  ));
}
```

> **변경사항:**
>
> - `thumbnailTime` → `thumbnail`
> - `quality` 제거됨 (고정 품질 사용)

---

## 🛠️ 고급 비디오 처리가 필요한 경우

제거된 기능이 꼭 필요하다면 다음 전문 서비스를 고려하세요:

### AWS MediaConvert

**장점:**

- 전문 비디오 트랜스코딩
- ABR (Adaptive Bitrate) 스트리밍 지원
- 다양한 해상도, 코덱, 품질 옵션

**사용 예시:**

```typescript
import { MediaConvert } from '@aws-sdk/client-mediaconvert';

// 다중 해상도 출력 생성
const job = await mediaConvert.createJob({
  OutputGroups: [
    {
      OutputGroupSettings: {
        Type: 'FILE_GROUP_SETTINGS',
        FileGroupSettings: {
          Destination: 's3://my-bucket/output/',
        },
      },
      Outputs: [
        { NameModifier: '-1080p' /* 1080p 설정 */ },
        { NameModifier: '-720p' /* 720p 설정 */ },
        { NameModifier: '-480p' /* 480p 설정 */ },
      ],
    },
  ],
});
```

### Cloudinary Video

**장점:**

- 실시간 변환 지원
- CDN 통합
- 간단한 URL 기반 API

**사용 예시:**

```typescript
// Cloudinary URL 변환
const videoUrl = cloudinary.url('video.mp4', {
  resource_type: 'video',
  width: 1280,
  height: 720,
  crop: 'limit',
  quality: 'auto',
  fetch_format: 'auto',
});
```

### Mux

**장점:**

- HLS/DASH 스트리밍 최적화
- 분석 기능 포함
- 개발자 친화적 API

---

## ❓ FAQ

### Q1: 왜 이러한 변경을 했나요?

**A:** 복잡도 감소, 유지보수성 향상, 리소스 사용 예측 가능성 개선을 위해 Shallow Features 전략을 채택했습니다.

### Q2: v1 API는 언제까지 지원되나요?

**A:** v1은 즉시 v2로 교체되었습니다. 별도 레거시 지원은 제공되지 않습니다.

### Q3: 기존 URL이 에러를 반환하나요?

**A:** 제거된 파라미터는 무시되고 유효한 파라미터만 처리됩니다. 예:

```
# v1 URL (여전히 동작하지만 일부 파라미터 무시됨)
?transform=resolution:720p,thumbnail:5
# 실제 처리: thumbnail:5만 적용, resolution은 무시됨
```

### Q4: 해상도 조정이 정말 필요한데 어떻게 하나요?

**A:** 다음 옵션을 고려하세요:

1. 업로드 전 FFmpeg로 처리
2. AWS MediaConvert 사용
3. Cloudinary Video API 사용

### Q5: 마이그레이션 지원을 받을 수 있나요?

**A:** [GitHub Issues](https://github.com/snapkit-studio/snapkit/issues)에서 질문하거나 [문의하기](mailto:support@snapkit.studio)로 연락하세요.

---

## 📚 추가 자료

- [CDN Transform Reference](./CDN_TRANSFORM_REFERENCE.md#-video-transform-shallow-features) - v2 API 전체 문서
- [README](../README.md) - Asset Transform 서비스 개요
- [CHANGELOG](../CHANGELOG.md) - 전체 변경사항 목록

---

## ✅ 마이그레이션 완료 체크리스트

완료된 항목에 체크하세요:

- [ ] 코드베이스에서 Video Transform 사용 검색 완료
- [ ] 제거된 파라미터 식별 완료
- [ ] 각 사용 사례에 대한 대안 선택 완료
- [ ] 코드 수정 완료
- [ ] 로컬 환경에서 테스트 완료
- [ ] 스테이징 환경에서 테스트 완료
- [ ] 프로덕션 배포 완료
- [ ] 모니터링 및 에러 확인 완료

---

**업데이트 일자:** 2025-01

**버전:** v2.0.0

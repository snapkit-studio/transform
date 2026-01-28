# 🎬 Lottie Transform 통합 가이드

프론트엔드 개발자를 위한 Snapkit Lottie Transform 통합 가이드

---

## 📋 목차

- [개요](#개요)
- [프론트엔드 통합](#프론트엔드-통합)
- [Lottie 라이브러리 통합](#lottie-라이브러리-통합)
- [일반적인 사용 패턴](#일반적인-사용-패턴)
- [성능 최적화](#성능-최적화)
- [트러블슈팅](#트러블슈팅)

---

## 개요

### 주요 기능

1. **JSON 최적화**
   - 크기 조정 (width, height)
   - 프레임 범위 지정 (start, end)
   - 속도 조절 (speed)
   - 배경색 추가 (background)

2. **정적 이미지 추출**
   - PNG 썸네일 생성
   - JPEG 썸네일 생성
   - 특정 프레임 선택

3. **애니메이션 변환**
   - GIF 애니메이션
   - MP4 비디오
   - WebM 비디오

4. **반응형 대응**
   - 디바이스별 크기 조정
   - 고밀도 디스플레이 (Retina)
   - 테마 변경 (다크/라이트 모드)

---

## 프론트엔드 통합

### React 통합

#### 1. 기본 Lottie 컴포넌트

```tsx
// components/LottieAnimation.tsx
interface LottieAnimationProps {
  name: string;
  width?: number;
  height?: number;
  loop?: boolean;
  autoplay?: boolean;
  speed?: number;
}

export const LottieAnimation: React.FC<LottieAnimationProps> = ({
  name,
  width = 400,
  height = 400,
  loop = true,
  autoplay = true,
  speed = 1.0,
}) => {
  const params = [`w:${width}`, `h:${height}`];
  if (speed !== 1.0) params.push(`speed:${speed}`);
  if (loop) params.push('loop');
  if (autoplay) params.push('autoplay');

  const transformStr = params.join(',');
  const src = `/cdn/v1/anim/${name}.json?transform=${transformStr}`;

  return (
    <lottie-player
      src={src}
      autoplay={autoplay}
      loop={loop}
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};

// 사용 예시
<LottieAnimation name="loading" width={200} height={200} speed={1.5} />;
```

#### 2. 테마 대응 Lottie

```tsx
// components/ThemedLottie.tsx
import { useTheme } from './ThemeProvider';

export const ThemedLottie: React.FC<{
  name: string;
  width?: number;
  height?: number;
}> = ({ name, width = 400, height = 400 }) => {
  const { isDark } = useTheme();
  const bgColor = isDark ? '1F1F1F' : 'FFFFFF';

  const src = `/cdn/v1/anim/${name}.json?transform=w:${width},h:${height},background:${bgColor}`;

  return (
    <lottie-player
      src={src}
      autoplay
      loop
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};

// 사용 예시
<ThemedLottie name="icon-animation" width={200} height={200} />;
```

#### 3. 프레임 범위 제어

```tsx
// components/PartialLottie.tsx
export const PartialLottie: React.FC<{
  name: string;
  start: number;
  end: number;
  width?: number;
  height?: number;
}> = ({ name, start, end, width = 400, height = 400 }) => {
  const src = `/cdn/v1/anim/${name}.json?transform=w:${width},h:${height},start:${start},end:${end}`;

  return (
    <lottie-player
      src={src}
      autoplay
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};

// 사용 예시
// 전체 애니메이션에서 30~90 프레임만 재생
<PartialLottie
  name="full-animation"
  start={30}
  end={90}
  width={600}
  height={600}
/>;
```

#### 4. PNG 썸네일 추출

```tsx
// components/LottieThumbnail.tsx
export const LottieThumbnail: React.FC<{
  name: string;
  frame?: number;
  width?: number;
  height?: number;
  quality?: number;
}> = ({ name, frame = 0, width = 400, height = 400, quality = 85 }) => {
  const params = [
    'format:png',
    frame > 0 ? `thumbnail:${frame}` : 'thumbnail',
    `w:${width}`,
    `h:${height}`,
    `quality:${quality}`,
  ].join(',');

  return (
    <img
      src={`/cdn/v1/anim/${name}.json?transform=${params}`}
      alt={`${name} thumbnail`}
      width={width}
      height={height}
      loading="lazy"
    />
  );
};

// 사용 예시
// 60번째 프레임을 PNG로 추출
<LottieThumbnail name="animation" frame={60} width={400} height={400} />;
```

#### 5. 반응형 Lottie

```tsx
// components/ResponsiveLottie.tsx
export const ResponsiveLottie: React.FC<{ name: string }> = ({ name }) => {
  const isMobile = window.innerWidth < 768;
  const width = isMobile ? 200 : 400;
  const height = isMobile ? 200 : 400;
  const speed = isMobile ? 1.2 : 1.0;

  const src = `/cdn/v1/anim/${name}.json?transform=w:${width},h:${height},speed:${speed}`;

  return (
    <lottie-player
      src={src}
      autoplay
      loop
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};
```

#### 6. Retina 디스플레이 대응 (PNG)

```tsx
// components/RetinaLottieThumbnail.tsx
export const RetinaLottieThumbnail: React.FC<{
  name: string;
  size?: number;
}> = ({ name, size = 200 }) => {
  return (
    <img
      src={`/cdn/v1/anim/${name}.json?transform=w:${size},h:${size},format:png,thumbnail,dpr:1,quality:80`}
      srcSet={`
        /cdn/v1/anim/${name}.json?transform=w:${size},h:${size},format:png,thumbnail,dpr:2,quality:80 2x,
        /cdn/v1/anim/${name}.json?transform=w:${size},h:${size},format:png,thumbnail,dpr:3,quality:80 3x
      `}
      alt={`${name} icon`}
      width={size}
      height={size}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
};
```

---

### Vue 통합

```vue
<!-- components/LottieAnimation.vue -->
<template>
  <lottie-player
    :src="animationUrl"
    :autoplay="autoplay"
    :loop="loop"
    :style="{ width: `${width}px`, height: `${height}px` }"
  />
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  name: { type: String, required: true },
  width: { type: Number, default: 400 },
  height: { type: Number, default: 400 },
  speed: { type: Number, default: 1.0 },
  loop: { type: Boolean, default: true },
  autoplay: { type: Boolean, default: true },
  background: { type: String, default: null },
});

const animationUrl = computed(() => {
  const params = [`w:${props.width}`, `h:${props.height}`];

  if (props.speed !== 1.0) params.push(`speed:${props.speed}`);
  if (props.loop) params.push('loop');
  if (props.autoplay) params.push('autoplay');
  if (props.background) params.push(`background:${props.background}`);

  const transformStr = params.join(',');
  return `/cdn/v1/anim/${props.name}.json?transform=${transformStr}`;
});
</script>

<!-- 사용 예시 -->
<LottieAnimation
  name="loading"
  :width="200"
  :height="200"
  :speed="1.5"
  background="FFFFFF"
/>
```

---

### HTML + Vanilla JS

```html
<!DOCTYPE html>
<html>
  <head>
    <title>Lottie 예제</title>
    <script src="https://unpkg.com/@lottiefiles/lottie-player@latest/dist/lottie-player.js"></script>
  </head>
  <body>
    <!-- 기본 Lottie 애니메이션 -->
    <lottie-player
      src="/cdn/v1/anim/loading.json?transform=w:400,h:400,loop"
      autoplay
      loop
      style="width: 400px; height: 400px;"
    ></lottie-player>

    <!-- 동적 Lottie 생성 -->
    <div id="lottie-container"></div>

    <script>
      // Lottie 헬퍼 함수
      function createLottieUrl(name, options = {}) {
        const {
          width = 400,
          height = 400,
          speed = 1.0,
          loop = true,
          background = null,
          start = null,
          end = null,
        } = options;

        const params = [`w:${width}`, `h:${height}`];

        if (speed !== 1.0) params.push(`speed:${speed}`);
        if (loop) params.push('loop');
        if (background) params.push(`background:${background}`);
        if (start !== null) params.push(`start:${start}`);
        if (end !== null) params.push(`end:${end}`);

        const transform = params.join(',');
        return `/cdn/v1/anim/${name}.json?transform=${transform}`;
      }

      // Lottie Player 생성
      function createLottiePlayer(name, options = {}) {
        const player = document.createElement('lottie-player');
        player.src = createLottieUrl(name, options);
        player.autoplay = options.autoplay !== false;
        player.loop = options.loop !== false;
        player.style.width = `${options.width || 400}px`;
        player.style.height = `${options.height || 400}px`;

        return player;
      }

      // 사용 예시
      const container = document.getElementById('lottie-container');
      const player = createLottiePlayer('spinner', {
        width: 200,
        height: 200,
        speed: 1.5,
        background: 'FFFFFF',
      });
      container.appendChild(player);
    </script>
  </body>
</html>
```

---

## Lottie 라이브러리 통합

### 1. lottie-react 통합

```tsx
import Lottie from 'lottie-react';
import { useEffect, useState } from 'react';

export const LottieWithReact: React.FC<{
  name: string;
  width?: number;
  height?: number;
}> = ({ name, width = 400, height = 400 }) => {
  const [animationData, setAnimationData] = useState(null);

  useEffect(() => {
    // Transform된 JSON을 fetch
    fetch(`/cdn/v1/anim/${name}.json?transform=w:${width},h:${height}`)
      .then((res) => res.json())
      .then((data) => setAnimationData(data));
  }, [name, width, height]);

  if (!animationData) return <div>Loading...</div>;

  return (
    <Lottie
      animationData={animationData}
      loop
      autoplay
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};

// 사용 예시
<LottieWithReact name="success" width={300} height={300} />;
```

### 2. lottie-web 통합

```typescript
import lottie from 'lottie-web';
import { useEffect, useRef } from 'react';

export const LottieWithWeb: React.FC<{
  name: string;
  width?: number;
  height?: number;
  speed?: number;
}> = ({ name, width = 400, height = 400, speed = 1.0 }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const animation = lottie.loadAnimation({
      container: containerRef.current,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      path: `/cdn/v1/anim/${name}.json?transform=w:${width},h:${height},speed:${speed}`
    });

    return () => animation.destroy();
  }, [name, width, height, speed]);

  return (
    <div
      ref={containerRef}
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};
```

### 3. @lottiefiles/lottie-player 통합

```tsx
// TypeScript 타입 선언
declare global {
  namespace JSX {
    interface IntrinsicElements {
      'lottie-player': any;
    }
  }
}

export const LottiePlayer: React.FC<{
  name: string;
  width?: number;
  height?: number;
  speed?: number;
  background?: string;
}> = ({ name, width = 400, height = 400, speed = 1.0, background }) => {
  const params = [`w:${width}`, `h:${height}`];
  if (speed !== 1.0) params.push(`speed:${speed}`);
  if (background) params.push(`background:${background}`);

  const src = `/cdn/v1/anim/${name}.json?transform=${params.join(',')}`;

  return (
    <lottie-player
      src={src}
      autoplay
      loop
      speed={speed}
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};
```

---

## 일반적인 사용 패턴

### 1. 로딩 스피너

```tsx
export const LoadingSpinner: React.FC = () => {
  return (
    <lottie-player
      src="/cdn/v1/anim/loading-spinner.json?transform=w:100,h:100,speed:1.5,loop"
      autoplay
      loop
      style={{ width: '100px', height: '100px' }}
    />
  );
};
```

### 2. 성공/실패 피드백

```tsx
export const SuccessAnimation: React.FC<{ onComplete?: () => void }> = ({
  onComplete,
}) => {
  return (
    <lottie-player
      src="/cdn/v1/anim/success.json?transform=w:200,h:200,start:0,end:60"
      autoplay
      style={{ width: '200px', height: '200px' }}
      onEvent={(event) => {
        if (event === 'complete' && onComplete) onComplete();
      }}
    />
  );
};
```

### 3. 인터랙티브 아이콘

```tsx
import { useState } from 'react';

export const InteractiveIcon: React.FC = () => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <lottie-player
        src={`/cdn/v1/anim/icon.json?transform=w:48,h:48${isHovered ? ',speed:1.5' : ''}`}
        autoplay={isHovered}
        style={{ width: '48px', height: '48px' }}
      />
    </div>
  );
};
```

### 4. 빈 상태 일러스트레이션

```tsx
export const EmptyState: React.FC<{ message: string }> = ({ message }) => {
  return (
    <div className="flex flex-col items-center justify-center p-8">
      <lottie-player
        src="/cdn/v1/anim/empty-box.json?transform=w:300,h:300,loop"
        autoplay
        loop
        style={{ width: '300px', height: '300px' }}
      />
      <p className="mt-4 text-gray-600">{message}</p>
    </div>
  );
};
```

### 5. 배경 애니메이션 (비디오)

```tsx
export const BackgroundAnimation: React.FC = () => {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <video
        autoPlay
        loop
        muted
        playsInline
        className="w-full h-full object-cover"
      >
        <source
          src="/cdn/v1/anim/background.json?transform=format:webm,w:1920,h:1080,quality:75"
          type="video/webm"
        />
        <source
          src="/cdn/v1/anim/background.json?transform=format:mp4,w:1920,h:1080,quality:75"
          type="video/mp4"
        />
      </video>
    </div>
  );
};
```

### 6. 마이크로 인터랙션

```tsx
export const LikeButton: React.FC = () => {
  const [liked, setLiked] = useState(false);

  return (
    <button onClick={() => setLiked(!liked)}>
      <lottie-player
        src={`/cdn/v1/anim/heart.json?transform=w:32,h:32${liked ? ',start:0,end:30' : ',start:30,end:60'}`}
        autoplay
        style={{ width: '32px', height: '32px' }}
      />
    </button>
  );
};
```

---

## 성능 최적화

### 1. 프리로딩 전략

```tsx
useEffect(() => {
  // 중요한 애니메이션 프리로드
  const criticalAnimations = ['loading', 'success', 'error'];

  criticalAnimations.forEach((name) => {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = `/cdn/v1/anim/${name}.json?transform=w:200,h:200`;
    document.head.appendChild(link);
  });
}, []);
```

### 2. 레이지 로딩

```tsx
import { lazy, Suspense } from 'react';

const LottieLazy = lazy(() => import('./LottieAnimation'));

export const LazyLottie: React.FC<{ name: string }> = ({ name }) => {
  return (
    <Suspense fallback={<div>Loading animation...</div>}>
      <LottieLazy name={name} />
    </Suspense>
  );
};
```

### 3. 조건부 렌더링

```tsx
import { useIntersectionObserver } from './hooks/useIntersectionObserver';

export const ViewportLottie: React.FC<{ name: string }> = ({ name }) => {
  const [ref, isVisible] = useIntersectionObserver();

  return (
    <div ref={ref}>
      {isVisible && (
        <lottie-player
          src={`/cdn/v1/anim/${name}.json?transform=w:400,h:400`}
          autoplay
          loop
        />
      )}
    </div>
  );
};
```

### 4. 프레임 범위 최적화

```tsx
// 긴 애니메이션에서 필요한 부분만 추출
const optimizedUrl =
  '/cdn/v1/anim/long.json?transform=start:30,end:90,w:400,h:400';

// 효과:
// - 파일 크기 감소 (120 프레임 → 60 프레임)
// - 로딩 시간 단축
// - 메모리 사용량 감소
```

### 5. 포맷 선택 전략

| 사용 사례       | 권장 포맷 | Transform 예시                                |
| --------------- | --------- | --------------------------------------------- |
| 클라이언트 재생 | JSON      | `?transform=w:400,h:400`                      |
| 정적 미리보기   | PNG       | `?transform=format:png,thumbnail,w:400,h:400` |
| 이메일          | GIF       | `?transform=format:gif,w:300,h:300`           |
| 배경 비디오     | MP4/WebM  | `?transform=format:mp4,w:1920,h:1080`         |

### 6. 캐싱 전략

```typescript
// URL 캐싱
const lottieUrlCache = new Map<string, string>();

export const getCachedLottieUrl = (
  name: string,
  options: LottieOptions,
): string => {
  const cacheKey = `${name}-${JSON.stringify(options)}`;

  if (!lottieUrlCache.has(cacheKey)) {
    const url = generateLottieUrl(name, options);
    lottieUrlCache.set(cacheKey, url);
  }

  return lottieUrlCache.get(cacheKey)!;
};
```

---

## 트러블슈팅

### 문제 1: 애니메이션이 재생되지 않음

**원인:**

- 잘못된 JSON 구조
- CORS 문제
- 파일 경로 오류

**해결:**

```bash
# 1. JSON 유효성 검사
curl https://cdn.snapkit.studio/cdn/v1/anim/loading.json | jq

# 2. Transform 파라미터 테스트
curl "https://cdn.snapkit.studio/cdn/v1/anim/loading.json?transform=w:400,h:400"

# 3. 브라우저 콘솔 확인
console.log('Animation URL:', animationUrl);
```

### 문제 2: 배경색이 적용되지 않음

**원인:**

- 잘못된 hex 포맷
- `#` 포함

**해결:**

```
❌ ?transform=background:#FFFFFF
✅ ?transform=background:FFFFFF
✅ ?transform=background:FFF
```

### 문제 3: 속도 조절이 작동하지 않음

**원인:**

- 범위 초과 (0.5 ~ 2.0)
- 클라이언트 라이브러리에서 재설정

**해결:**

```tsx
// ❌ 서버와 클라이언트 모두 speed 설정
<lottie-player
  src="/cdn/v1/anim/loading.json?transform=speed:1.5"
  speed={2.0}  // ← 충돌
/>

// ✅ 서버에서만 설정
<lottie-player
  src="/cdn/v1/anim/loading.json?transform=speed:1.5"
/>
```

### 문제 4: PNG 썸네일이 생성되지 않음

**원인:**

- `format` 파라미터 누락
- `thumbnail` 파라미터 누락

**해결:**

```
❌ ?transform=w:400,h:400
❌ ?transform=format:png,w:400,h:400
✅ ?transform=format:png,thumbnail,w:400,h:400
✅ ?transform=format:png,thumbnail:30,w:400,h:400
```

### 문제 5: GIF 변환 시 파일 크기가 큼

**원인:**

- GIF 포맷의 한계
- 높은 해상도
- 긴 애니메이션

**해결:**

```
# 크기 최적화
?transform=format:gif,w:300,h:300,quality:75

# 프레임 범위 제한
?transform=format:gif,w:300,h:300,start:0,end:60

# 대안: WebM 사용
?transform=format:webm,w:800,h:800,quality:75
```

### 문제 6: 모바일에서 성능 저하

**원인:**

- 너무 큰 애니메이션
- 복잡한 레이어
- 동시 재생 개수

**해결:**

```tsx
// 모바일 최적화
const isMobile = window.innerWidth < 768;
const animUrl = isMobile
  ? '/cdn/v1/anim/hero.json?transform=w:300,h:300,start:30,end:90'
  : '/cdn/v1/anim/hero.json?transform=w:600,h:600';

// 단순화된 버전 사용
<lottie-player src={animUrl} autoplay loop />;
```

---

## 추가 리소스

- [Lottie Transform 파라미터 레퍼런스](./LOTTIE_TRANSFORM_REFERENCE.md)
- [CDN Transform 레퍼런스](./CDN_TRANSFORM_REFERENCE.md)
- [Transform 통합 가이드](./TRANSFORM_INTEGRATION_GUIDE.md)

### 외부 라이브러리

- [Lottie Web](https://github.com/airbnb/lottie-web)
- [Lottie React](https://www.npmjs.com/package/lottie-react)
- [Lottie Player](https://lottiefiles.com/web-player)
- [Lottie Files](https://lottiefiles.com/)
- [Puppeteer Lottie](https://github.com/transitive-bullshit/puppeteer-lottie)

---

## 📞 문의 및 지원

- **문서 버전:** v1.0.0
- **최종 업데이트:** 2025-01-07
- **작성자:** Snapkit CDN Team

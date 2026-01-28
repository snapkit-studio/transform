# 🎨 Icon Transform 통합 가이드

프론트엔드 개발자를 위한 Snapkit Icon Transform 통합 가이드

---

## 📋 목차

- [개요](#개요)
- [프론트엔드 통합](#프론트엔드-통합)
- [디자인 시스템 통합](#디자인-시스템-통합)
- [성능 최적화](#성능-최적화)
- [트러블슈팅](#트러블슈팅)

---

## 개요

### 주요 기능

1. **SVG 최적화**
   - SVGO 기반 파일 크기 감소
   - 메타데이터 제거
   - 코드 압축

2. **동적 색상 변경**
   - 테마 변경 대응 (다크/라이트 모드)
   - 브랜드 컬러 시스템 통합
   - 상태별 색상 (hover, active, disabled)

3. **반응형 크기**
   - 디바이스별 크기 조정
   - 고밀도 디스플레이 대응 (Retina)
   - ViewBox 자동 조정

4. **포맷 변환**
   - SVG → PNG/WebP/AVIF
   - PWA 아이콘 생성
   - Email 템플릿용 래스터 이미지

---

## 프론트엔드 통합

### React 통합

#### 1. 기본 아이콘 컴포넌트

```tsx
// components/Icon.tsx
interface IconProps {
  name: string;
  size?: number;
  color?: string;
  className?: string;
}

export const Icon: React.FC<IconProps> = ({
  name,
  size = 24,
  color,
  className,
}) => {
  const params = new URLSearchParams();
  params.append('transform', `size:${size},optimize`);
  if (color) params.append('transform', `,color:${color}`);

  return (
    <img
      src={`/cdn/v1/icon/${name}.svg?${params.toString()}`}
      alt={name}
      className={className}
      loading="lazy"
    />
  );
};

// 사용 예시
<Icon name="menu" size={24} color="#000000" />;
```

#### 2. 테마 대응 아이콘

```tsx
// components/ThemedIcon.tsx
import { useTheme } from './ThemeProvider';

export const ThemedIcon: React.FC<{ name: string; size?: number }> = ({
  name,
  size = 24,
}) => {
  const { isDark } = useTheme();
  const color = isDark ? '#ffffff' : '#000000';

  return (
    <img
      src={`/cdn/v1/icon/${name}.svg?transform=size:${size},color:${color},optimize`}
      alt={name}
    />
  );
};

// 사용 예시
<ThemedIcon name="sun" size={24} />;
```

#### 3. 반응형 아이콘

```tsx
// components/ResponsiveIcon.tsx
export const ResponsiveIcon: React.FC<{ name: string }> = ({ name }) => {
  return (
    <picture>
      <source
        media="(min-width: 1024px)"
        srcSet={`/cdn/v1/icon/${name}.svg?transform=size:32,optimize`}
      />
      <source
        media="(min-width: 768px)"
        srcSet={`/cdn/v1/icon/${name}.svg?transform=size:24,optimize`}
      />
      <img
        src={`/cdn/v1/icon/${name}.svg?transform=size:16,optimize`}
        alt={name}
        loading="lazy"
      />
    </picture>
  );
};
```

#### 4. 고밀도 디스플레이 대응

```tsx
// components/RetinaIcon.tsx
export const RetinaIcon: React.FC<{ name: string; size?: number }> = ({
  name,
  size = 24,
}) => {
  return (
    <img
      src={`/cdn/v1/icon/${name}.svg?transform=size:${size},format:png`}
      srcSet={`
        /cdn/v1/icon/${name}.svg?transform=size:${size},dpr:2,format:png 2x,
        /cdn/v1/icon/${name}.svg?transform=size:${size},dpr:3,format:png 3x
      `}
      alt={name}
      width={size}
      height={size}
    />
  );
};
```

---

### Vue 통합

```vue
<!-- components/Icon.vue -->
<template>
  <img :src="iconUrl" :alt="name" :class="className" loading="lazy" />
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 24 },
  color: { type: String, default: null },
  className: { type: String, default: '' },
});

const iconUrl = computed(() => {
  let transform = `size:${props.size},optimize`;
  if (props.color) transform += `,color:${props.color}`;

  return `/cdn/v1/icon/${props.name}.svg?transform=${transform}`;
});
</script>

<!-- 사용 예시 -->
<Icon name="menu" :size="24" color="#000000" />
```

---

### HTML + Vanilla JS

```html
<!DOCTYPE html>
<html>
  <head>
    <title>Icon 예제</title>
    <style>
      .icon {
        display: inline-block;
        vertical-align: middle;
      }
    </style>
  </head>
  <body>
    <!-- 기본 아이콘 -->
    <img
      src="/cdn/v1/icon/menu.svg?transform=size:24,optimize"
      alt="메뉴"
      class="icon"
    />

    <!-- 다이나믹 아이콘 -->
    <div id="icon-container"></div>

    <script>
      // 아이콘 헬퍼 함수
      function createIcon(name, options = {}) {
        const { size = 24, color, optimize = true } = options;

        let transform = `size:${size}`;
        if (color) transform += `,color:${color}`;
        if (optimize) transform += `,optimize`;

        const img = document.createElement('img');
        img.src = `/cdn/v1/icon/${name}.svg?transform=${transform}`;
        img.alt = name;
        img.className = 'icon';

        return img;
      }

      // 사용 예시
      const container = document.getElementById('icon-container');
      container.appendChild(createIcon('home', { size: 32, color: '#ff0000' }));
    </script>
  </body>
</html>
```

---

## 디자인 시스템 통합

### 1. Tailwind CSS 통합

```typescript
// lib/icon-utils.ts
export const getIconUrl = (
  name: string,
  options: {
    size?: number;
    color?: string;
    optimize?: boolean;
  } = {}
): string => {
  const { size = 24, color, optimize = true } = options;

  let transform = `size:${size}`;
  if (color) transform += `,color:${color}`;
  if (optimize) transform += `,optimize`;

  return `/cdn/v1/icon/${name}.svg?transform=${transform}`;
};

// 사용 예시
<img
  src={getIconUrl('menu', { size: 24, color: 'currentColor' })}
  className="w-6 h-6 text-gray-900 dark:text-white"
/>
```

### 2. CSS 변수를 활용한 테마

```css
/* theme.css */
:root {
  --icon-color-primary: #000000;
  --icon-color-secondary: #666666;
  --icon-size-sm: 16;
  --icon-size-md: 24;
  --icon-size-lg: 32;
}

[data-theme='dark'] {
  --icon-color-primary: #ffffff;
  --icon-color-secondary: #cccccc;
}
```

```tsx
// components/ThemedIcon.tsx
export const ThemedIcon: React.FC<{ name: string }> = ({ name }) => {
  const color = getComputedStyle(document.documentElement)
    .getPropertyValue('--icon-color-primary')
    .trim();

  return (
    <img
      src={`/cdn/v1/icon/${name}.svg?transform=size:24,color:${color},optimize`}
      alt={name}
    />
  );
};
```

### 3. 디자인 토큰 통합

```typescript
// design-tokens.ts
export const iconTokens = {
  size: {
    xs: 12,
    sm: 16,
    md: 24,
    lg: 32,
    xl: 48
  },
  color: {
    primary: '#2563eb',
    secondary: '#64748b',
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444'
  }
};

// components/Icon.tsx
import { iconTokens } from './design-tokens';

export const Icon: React.FC<{
  name: string;
  size?: keyof typeof iconTokens.size;
  color?: keyof typeof iconTokens.color;
}> = ({
  name,
  size = 'md',
  color = 'primary'
}) => {
  const sizeValue = iconTokens.size[size];
  const colorValue = iconTokens.color[color];

  return (
    <img
      src={`/cdn/v1/icon/${name}.svg?transform=size:${sizeValue},color:${colorValue},optimize`}
      alt={name}
    />
  );
};

// 사용 예시
<Icon name="check" size="lg" color="success" />
```

---

## 성능 최적화

### 1. 이미지 로딩 전략

```tsx
// 지연 로딩 (Lazy Loading)
<img
  src={iconUrl}
  alt="icon"
  loading="lazy" // ← 브라우저 네이티브 지연 로딩
/>;

// Intersection Observer를 활용한 커스텀 지연 로딩
import { useIntersectionObserver } from './hooks/useIntersectionObserver';

export const LazyIcon: React.FC<{ name: string }> = ({ name }) => {
  const [ref, isVisible] = useIntersectionObserver();

  return (
    <div ref={ref}>
      {isVisible && (
        <img
          src={`/cdn/v1/icon/${name}.svg?transform=optimize,minify`}
          alt={name}
        />
      )}
    </div>
  );
};
```

### 2. 캐싱 전략

```typescript
// Icon URL 캐싱
const iconUrlCache = new Map<string, string>();

export const getCachedIconUrl = (
  name: string,
  options: IconOptions,
): string => {
  const cacheKey = `${name}-${JSON.stringify(options)}`;

  if (!iconUrlCache.has(cacheKey)) {
    const url = generateIconUrl(name, options);
    iconUrlCache.set(cacheKey, url);
  }

  return iconUrlCache.get(cacheKey)!;
};
```

### 3. 프리로딩

```tsx
// 중요한 아이콘 프리로드
useEffect(() => {
  const criticalIcons = ['menu', 'close', 'search'];

  criticalIcons.forEach((name) => {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = `/cdn/v1/icon/${name}.svg?transform=optimize`;
    document.head.appendChild(link);
  });
}, []);
```

### 4. Data URI 인라인

```css
/* 작은 아이콘은 CSS에 직접 삽입 */
.icon-check {
  background-image: url('/cdn/v1/icon/check.svg?transform=format:datauri,size:16');
  width: 16px;
  height: 16px;
  background-size: contain;
}
```

---

## 트러블슈팅

### 문제 1: 아이콘이 표시되지 않음

**원인:**

- 잘못된 경로
- S3에 파일이 없음
- CORS 설정 문제

**해결:**

```bash
# 1. 경로 확인
curl https://cdn.snapkit.studio/cdn/v1/icon/menu.svg

# 2. Transform 파라미터 테스트
curl "https://cdn.snapkit.studio/cdn/v1/icon/menu.svg?transform=size:24"

# 3. 브라우저 개발자 도구에서 네트워크 탭 확인
```

### 문제 2: 색상이 변경되지 않음

**원인:**

- SVG에 하드코딩된 `fill` 속성
- `currentColor` 미지원

**해결:**

```svg
<!-- ❌ 하드코딩된 색상 -->
<path fill="#000000" />

<!-- ✅ 동적 색상 -->
<path fill="currentColor" />

<!-- Transform으로 강제 변경 -->
?transform=fill:none,stroke:#ff0000
```

### 문제 3: 래스터 변환 시 품질 저하

**원인:**

- 너무 낮은 `quality` 값
- DPR 미적용

**해결:**

```
<!-- 고품질 PNG -->
?transform=format:png,size:512,quality:100,dpr:2
```

### 문제 4: 파일 크기가 큰 경우

**원인:**

- 최적화 미적용
- 불필요한 메타데이터

**해결:**

```
<!-- 최적화 적용 -->
?transform=optimize,minify,removeMetadata,size:16
```

---

## 추가 리소스

- [Icon Transform 파라미터 레퍼런스](./ICON_TRANSFORM_REFERENCE.md)
- [CDN Transform 레퍼런스](./CDN_TRANSFORM_REFERENCE.md)
- [Transform 통합 가이드](./TRANSFORM_INTEGRATION_GUIDE.md)

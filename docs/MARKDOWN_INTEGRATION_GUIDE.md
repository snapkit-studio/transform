# 📝 Markdown Transform 통합 가이드

프론트엔드 개발자를 위한 Snapkit Markdown Transform 통합 가이드

---

## 📋 목차

- [개요](#개요)
- [프론트엔드 통합](#프론트엔드-통합)
- [CMS 통합](#cms-통합)
- [성능 최적화](#성능-최적화)
- [보안 고려사항](#보안-고려사항)
- [트러블슈팅](#트러블슈팅)

---

## 개요

### 주요 기능

1. **Markdown → HTML 변환**
   - GitHub Flavored Markdown (GFM) 지원
   - 코드 블록 하이라이팅
   - 테이블, 체크리스트 등 확장 문법

2. **Front-matter 메타데이터 추출**
   - YAML 형식 메타데이터 파싱
   - 제목, 날짜, 작성자, 태그 등 구조화된 정보 추출
   - JSON 형태로 반환

3. **XSS 방지**
   - HTML 정제 (Sanitization)
   - 위험한 태그 및 속성 제거
   - 안전한 콘텐츠 렌더링

4. **테마 지원**
   - GitHub 스타일 테마
   - 기본 테마
   - 다크 테마

---

## 프론트엔드 통합

### React 통합

#### 1. 기본 Markdown 뷰어

```tsx
// components/MarkdownViewer.tsx
interface MarkdownViewerProps {
  docPath: string;
  theme?: 'github' | 'default' | 'dark';
  sanitize?: boolean;
}

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({
  docPath,
  theme = 'default',
  sanitize = true,
}) => {
  const [html, setHtml] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    const transform = ['format:html', `theme:${theme}`, sanitize && 'sanitize']
      .filter(Boolean)
      .join(',');

    fetch(`/cdn/v1/docs/${docPath}?transform=${transform}`)
      .then((res) => res.text())
      .then(setHtml);
  }, [docPath, theme, sanitize]);

  return (
    <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
  );
};

// 사용 예시
<MarkdownViewer docPath="user-guide.md" theme="github" sanitize={true} />;
```

---

#### 2. 테마 전환 지원

```tsx
// components/ThemedMarkdown.tsx
import { useTheme } from './ThemeProvider';

export const ThemedMarkdown: React.FC<{ docPath: string }> = ({ docPath }) => {
  const { isDark } = useTheme();
  const theme = isDark ? 'dark' : 'github';

  return <MarkdownViewer docPath={docPath} theme={theme} />;
};

// 사용 예시
<ThemedMarkdown docPath="docs/getting-started.md" />;
```

---

#### 3. 블로그 포스트 메타데이터 추출

```tsx
// hooks/useBlogPosts.ts
interface BlogPost {
  slug: string;
  title: string;
  date: string;
  author: string;
  tags: string[];
  description: string;
}

export function useBlogPosts() {
  const [posts, setPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    async function loadPosts() {
      const postSlugs = ['post-1', 'post-2', 'post-3'];

      const postsData = await Promise.all(
        postSlugs.map(async (slug) => {
          const response = await fetch(
            `/cdn/v1/blog/${slug}.md?transform=extractMeta,format:json`,
          );
          const { metadata } = await response.json();

          return {
            slug,
            ...metadata,
          };
        }),
      );

      setPosts(postsData);
    }

    loadPosts();
  }, []);

  return posts;
}

// 사용 예시
function BlogList() {
  const posts = useBlogPosts();

  return (
    <div>
      {posts.map((post) => (
        <BlogCard
          key={post.slug}
          title={post.title}
          date={post.date}
          author={post.author}
          tags={post.tags}
        />
      ))}
    </div>
  );
}
```

---

#### 4. 문서 검색 기능

```tsx
// hooks/useDocSearch.ts
interface SearchResult {
  path: string;
  title: string;
  description: string;
  contentLength: number;
}

export function useDocSearch(query: string) {
  const [results, setResults] = useState<SearchResult[]>([]);

  useEffect(() => {
    if (!query) {
      setResults([]);
      return;
    }

    async function search() {
      // 1. 검색 인덱스에서 매칭되는 문서 경로 가져오기
      const matchedPaths = await searchIndex(query);

      // 2. 각 문서의 메타데이터 추출
      const resultsData = await Promise.all(
        matchedPaths.map(async (path) => {
          const response = await fetch(
            `/cdn/v1/docs/${path}?transform=extractMeta,format:json`,
          );
          const { metadata, contentLength } = await response.json();

          return {
            path,
            title: metadata.title,
            description: metadata.description,
            contentLength,
          };
        }),
      );

      setResults(resultsData);
    }

    search();
  }, [query]);

  return results;
}
```

---

### Next.js 통합

#### 1. Metadata API 통합

```tsx
// app/blog/[slug]/page.tsx
export async function generateMetadata({ params }) {
  const response = await fetch(
    `${process.env.CDN_URL}/blog/${params.slug}.md?transform=extractMeta,format:json`,
    { next: { revalidate: 3600 } },
  );

  const { metadata } = await response.json();

  return {
    title: metadata.title,
    description: metadata.description,
    authors: [{ name: metadata.author }],
    openGraph: {
      title: metadata.title,
      description: metadata.description,
      type: 'article',
      publishedTime: metadata.date,
      images: metadata.coverImage,
    },
    twitter: {
      card: 'summary_large_image',
      title: metadata.title,
      description: metadata.description,
      images: metadata.coverImage,
    },
  };
}

export default async function BlogPost({ params }) {
  const html = await fetch(
    `${process.env.CDN_URL}/blog/${params.slug}.md?transform=format:html,theme:github,sanitize`,
  ).then((res) => res.text());

  return (
    <article className="markdown-body">
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}
```

---

#### 2. Static Site Generation (SSG)

```tsx
// app/docs/[...slug]/page.tsx
export async function generateStaticParams() {
  // 모든 문서 경로 수집
  const docs = ['getting-started', 'api-reference', 'guides/tutorial'];

  return docs.map((slug) => ({
    slug: slug.split('/'),
  }));
}

export default async function DocPage({ params }) {
  const docPath = params.slug.join('/');

  const html = await fetch(
    `${process.env.CDN_URL}/docs/${docPath}.md?transform=format:html,theme:github,sanitize`,
    { cache: 'force-cache' },
  ).then((res) => res.text());

  return (
    <div className="docs-container">
      <aside>
        <TableOfContents />
      </aside>
      <main>
        <div
          className="markdown-body"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </main>
    </div>
  );
}
```

---

#### 3. RSS Feed 생성

```tsx
// app/rss.xml/route.ts
export async function GET() {
  const postSlugs = await getPostSlugs();

  const posts = await Promise.all(
    postSlugs.map(async (slug) => {
      const [metaResponse, htmlResponse] = await Promise.all([
        fetch(
          `${process.env.CDN_URL}/blog/${slug}.md?transform=extractMeta,format:json`,
        ),
        fetch(
          `${process.env.CDN_URL}/blog/${slug}.md?transform=format:html,sanitize`,
        ),
      ]);

      const { metadata } = await metaResponse.json();
      const html = await htmlResponse.text();

      return {
        title: metadata.title,
        link: `https://example.com/blog/${slug}`,
        pubDate: new Date(metadata.date).toUTCString(),
        description: html,
      };
    }),
  );

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0">
      <channel>
        <title>My Blog</title>
        <link>https://example.com</link>
        <description>Blog RSS Feed</description>
        ${posts
          .map(
            (post) => `
          <item>
            <title>${post.title}</title>
            <link>${post.link}</link>
            <pubDate>${post.pubDate}</pubDate>
            <description><![CDATA[${post.description}]]></description>
          </item>
        `,
          )
          .join('')}
      </channel>
    </rss>
  `;

  return new Response(rss, {
    headers: {
      'Content-Type': 'application/xml',
    },
  });
}
```

---

### Vue.js 통합

```vue
<!-- components/MarkdownViewer.vue -->
<template>
  <div class="markdown-body" v-html="html"></div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{
  docPath: string;
  theme?: 'github' | 'default' | 'dark';
  sanitize?: boolean;
}>();

const html = ref('');

watch(
  () => [props.docPath, props.theme, props.sanitize],
  async () => {
    const transform = [
      'format:html',
      `theme:${props.theme || 'default'}`,
      props.sanitize !== false && 'sanitize',
    ]
      .filter(Boolean)
      .join(',');

    const response = await fetch(
      `/cdn/v1/docs/${props.docPath}?transform=${transform}`,
    );

    html.value = await response.text();
  },
  { immediate: true },
);
</script>

<style>
@import 'github-markdown-css';
</style>
```

---

## CMS 통합

### Notion Integration

```typescript
// lib/notion-markdown.ts
import { Client } from '@notionhq/client';

const notion = new Client({ auth: process.env.NOTION_TOKEN });

async function exportNotionPageToMarkdown(pageId: string) {
  // 1. Notion 페이지 가져오기
  const page = await notion.pages.retrieve({ page_id: pageId });

  // 2. Markdown으로 변환 (notion-to-md 등 라이브러리 사용)
  const markdown = await convertToMarkdown(page);

  // 3. CDN에 업로드 후 URL 반환
  const cdnPath = await uploadToCDN(markdown);

  return {
    previewUrl: `${CDN_URL}/${cdnPath}?transform=format:html,theme:github,sanitize`,
    metaUrl: `${CDN_URL}/${cdnPath}?transform=extractMeta,format:json`,
  };
}
```

---

### WordPress Integration

```php
// wp-content/themes/mytheme/functions.php
function get_markdown_post_html($post_id) {
    $markdown_content = get_post_meta($post_id, 'markdown_content', true);

    if (!$markdown_content) {
        return get_the_content();
    }

    // CDN에서 HTML 가져오기
    $cdn_url = "https://cdn.example.com/posts/{$post_id}.md?transform=format:html,theme:default,sanitize";

    $response = wp_remote_get($cdn_url);

    if (is_wp_error($response)) {
        return get_the_content();
    }

    return wp_remote_retrieve_body($response);
}

// single.php
<?php echo get_markdown_post_html(get_the_ID()); ?>
```

---

## 성능 최적화

### 1. 캐싱 전략

```typescript
// lib/markdown-cache.ts
const cache = new Map<string, { html: string; timestamp: number }>();
const CACHE_TTL = 30 * 60 * 1000; // 30분

export async function getCachedMarkdown(
  docPath: string,
  theme: string = 'default',
): Promise<string> {
  const cacheKey = `${docPath}:${theme}`;
  const cached = cache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.html;
  }

  const html = await fetch(
    `/cdn/v1/docs/${docPath}?transform=format:html,theme:${theme},sanitize`,
  ).then((res) => res.text());

  cache.set(cacheKey, {
    html,
    timestamp: Date.now(),
  });

  return html;
}
```

---

### 2. 프리로딩

```tsx
// components/DocList.tsx
export function DocList({ docs }) {
  // 메타데이터 먼저 로드
  const [metadata, setMetadata] = useState([]);

  useEffect(() => {
    Promise.all(
      docs.map((doc) =>
        fetch(`/cdn/v1/docs/${doc}.md?transform=extractMeta,format:json`).then(
          (res) => res.json(),
        ),
      ),
    ).then(setMetadata);
  }, [docs]);

  // 호버 시 HTML 프리로드
  const preloadDoc = (docPath: string) => {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = `/cdn/v1/docs/${docPath}?transform=format:html,sanitize`;
    document.head.appendChild(link);
  };

  return (
    <ul>
      {metadata.map((meta, index) => (
        <li key={docs[index]} onMouseEnter={() => preloadDoc(docs[index])}>
          <a href={`/docs/${docs[index]}`}>{meta.metadata.title}</a>
        </li>
      ))}
    </ul>
  );
}
```

---

### 3. Service Worker 캐싱

```javascript
// service-worker.js
const MARKDOWN_CACHE = 'markdown-v1';

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Markdown Transform 요청 캐싱
  if (url.pathname.startsWith('/cdn/v1/') && url.pathname.endsWith('.md')) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        if (response) {
          return response;
        }

        return fetch(event.request).then((response) => {
          // 성공 응답만 캐싱
          if (response && response.status === 200) {
            const responseClone = response.clone();

            caches.open(MARKDOWN_CACHE).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }

          return response;
        });
      }),
    );
  }
});
```

---

## 보안 고려사항

### 1. XSS 방지

```tsx
// ⚠️ 나쁜 예: sanitize 없이 사용
<div dangerouslySetInnerHTML={{
  __html: await fetch(
    `/cdn/v1/untrusted.md?transform=format:html`
  ).then(r => r.text())
}} />

// ✅ 좋은 예: sanitize 활성화
<div dangerouslySetInnerHTML={{
  __html: await fetch(
    `/cdn/v1/untrusted.md?transform=format:html,sanitize`
  ).then(r => r.text())
}} />
```

---

### 2. Content Security Policy (CSP)

```html
<!-- 페이지 헤더 -->
<meta
  http-equiv="Content-Security-Policy"
  content="default-src 'self'; img-src 'self' https://cdn.example.com"
/>
```

---

### 3. 신뢰할 수 있는 콘텐츠만 렌더링

```typescript
// lib/content-validator.ts
const TRUSTED_SOURCES = [
  'docs/',
  'blog/',
  'guides/'
];

export function isTrustedContent(docPath: string): boolean {
  return TRUSTED_SOURCES.some(source => docPath.startsWith(source));
}

// 사용
function MarkdownViewer({ docPath }) {
  const sanitize = !isTrustedContent(docPath);

  return (
    <div
      dangerouslySetInnerHTML={{
        __html: fetchMarkdown(docPath, sanitize)
      }}
    />
  );
}
```

---

## 트러블슈팅

### 1. 스타일이 적용되지 않는 경우

**문제:** HTML은 렌더링되지만 스타일이 없음

**해결:**

```tsx
// CSS 라이브러리 추가
import 'github-markdown-css/github-markdown.css';

// 또는 CDN
<link
  rel="stylesheet"
  href="https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.1.0/github-markdown.min.css"
/>;
```

---

### 2. 메타데이터 추출 실패

**문제:** `extractMeta` 사용 시 빈 객체 반환

**원인:** Front-matter 형식 오류

**해결:**

```markdown
---
title: '올바른 제목'
date: '2025-01-07'
author: '작성자'
---

# 본문 시작
```

---

### 3. 큰 문서 로딩 느림

**문제:** 대용량 Markdown 문서 렌더링 지연

**해결:**

```typescript
// 페이지네이션 또는 스크롤 기반 로딩
function PaginatedMarkdown({ docPath, pageSize = 1000 }) {
  const [page, setPage] = useState(1);

  // 메타데이터에서 전체 길이 확인
  const { contentLength } = await fetch(
    `/cdn/v1/docs/${docPath}?transform=extractMeta,format:json`,
  ).then((r) => r.json());

  // 필요한 만큼만 로드
  // (실제 구현은 서버 측 지원 필요)
}
```

---

### 4. CORS 에러

**문제:** 크로스 도메인 요청 실패

**해결:**

```typescript
// CDN 서버에서 CORS 헤더 설정 필요
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, OPTIONS

// 또는 프록시 사용
// next.config.js
module.exports = {
  async rewrites() {
    return [
      {
        source: '/cdn/:path*',
        destination: 'https://cdn.example.com/:path*',
      },
    ];
  },
};
```

---

## 추가 리소스

- [Markdown Transform Reference](./MARKDOWN_TRANSFORM_REFERENCE.md)
- [CDN Transform Reference](./CDN_TRANSFORM_REFERENCE.md)
- [Image-Proxy Documentation](./README.md)
- [GitHub Markdown CSS](https://github.com/sindresorhus/github-markdown-css)

# 📝 Snapkit Markdown Transform 파라미터 완벽 가이드

Markdown 문서 변환 및 처리를 위한 Transform 파라미터 레퍼런스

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
?transform=format:html,sanitize,theme:github,extractMeta
           └─────┬────┘ └──┬──┘ └─────┬─────┘ └────┬───┘
               format   boolean    theme        boolean
```

---

## 지원 포맷

### 입력 포맷

```
md, markdown, mdown, mkd, mkdn (모두 Markdown으로 인식)
```

### 출력 포맷

```
html, json, auto (기본값: html)
```

---

## 전체 파라미터 목록

| 카테고리       | 파라미터      | 타입    | 값/범위                     | 설명                                     |
| -------------- | ------------- | ------- | --------------------------- | ---------------------------------------- |
| **출력**       | `format`      | string  | `html`, `json`, `auto`      | 출력 포맷                                |
| **보안**       | `sanitize`    | boolean | -                           | XSS 방지를 위한 HTML 정제 (기본값: true) |
| **메타데이터** | `extractMeta` | boolean | -                           | Front-matter 메타데이터 추출             |
| **스타일**     | `theme`       | string  | `github`, `default`, `dark` | HTML 테마 적용                           |

---

## 실제 사용 사례

### 1️⃣ Markdown → HTML 변환 (기본)

```
?transform=format:html
```

**결과:** HTML로 변환된 마크다운

**사용 시나리오:**

```jsx
// React 컴포넌트에서 마크다운 렌더링
function MarkdownViewer({ docPath }) {
  return (
    <iframe
      src={`/cdn/v1/docs/${docPath}.md?transform=format:html`}
      title="문서 뷰어"
    />
  );
}
```

---

### 2️⃣ GitHub 스타일 테마 적용

```
?transform=format:html,theme:github,sanitize
```

**결과:** GitHub 스타일 HTML + XSS 방지

**사용 시나리오:**

```html
<!-- 블로그 포스트 렌더링 -->
<article class="markdown-body">
  <iframe
    src="/cdn/v1/blog/post.md?transform=format:html,theme:github,sanitize"
    sandbox="allow-same-origin"
  ></iframe>
</article>
```

---

### 3️⃣ Front-matter 메타데이터 추출

```
?transform=extractMeta,format:json
```

**결과:** JSON 형태의 메타데이터

```json
{
  "metadata": {
    "title": "블로그 포스트 제목",
    "date": "2025-01-07",
    "author": "작성자명",
    "tags": ["tag1", "tag2"]
  },
  "hasContent": true,
  "contentLength": 1234
}
```

**사용 시나리오:**

```typescript
// 블로그 포스트 목록 생성
async function getBlogPosts() {
  const posts = await Promise.all(
    postPaths.map(async (path) => {
      const response = await fetch(
        `/cdn/v1/blog/${path}?transform=extractMeta,format:json`,
      );
      const { metadata } = await response.json();
      return metadata;
    }),
  );
  return posts;
}
```

---

### 4️⃣ 다크 모드 마크다운

```
?transform=format:html,theme:dark
```

**결과:** 다크 테마 HTML

**사용 시나리오:**

```tsx
// 테마별 마크다운 렌더링
function ThemedMarkdown({ docPath, isDarkMode }) {
  const theme = isDarkMode ? 'dark' : 'default';

  return (
    <iframe
      src={`/cdn/v1/docs/${docPath}.md?transform=format:html,theme:${theme}`}
    />
  );
}
```

---

### 5️⃣ XSS 방지 없이 원본 HTML 유지

```
?transform=format:html
```

(sanitize는 기본값이 true이므로, false로 설정하려면 서버 설정 필요)

**⚠️ 주의:** 신뢰할 수 있는 콘텐츠에만 사용하세요.

**사용 시나리오:**

```jsx
// 관리자 전용 문서 뷰어 (HTML 태그 보존)
function AdminDocViewer({ docPath }) {
  return (
    <div
      dangerouslySetInnerHTML={{
        __html: fetchMarkdown(
          `/cdn/v1/docs/${docPath}.md?transform=format:html`,
        ),
      }}
    />
  );
}
```

---

### 6️⃣ 문서 미리보기 (메타데이터만)

```
?transform=extractMeta,format:json
```

**결과:** 메타데이터 + 콘텐츠 길이 정보

**사용 시나리오:**

```typescript
// 검색 결과 미리보기
async function searchDocuments(query: string) {
  const results = await searchIndex(query);

  return Promise.all(
    results.map(async (result) => {
      const meta = await fetch(
        `/cdn/v1/docs/${result.path}?transform=extractMeta,format:json`,
      ).then((r) => r.json());

      return {
        title: meta.metadata.title,
        description: meta.metadata.description,
        contentLength: meta.contentLength,
      };
    }),
  );
}
```

---

### 7️⃣ 블로그 RSS 피드 생성

```
?transform=format:html,sanitize
```

**결과:** 안전한 HTML (RSS에 삽입 가능)

**사용 시나리오:**

```typescript
// RSS 피드 생성
async function generateRSSFeed() {
  const posts = await getBlogPosts();

  return `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0">
      <channel>
        ${posts
          .map(
            (post) => `
          <item>
            <title>${post.title}</title>
            <description>
              <![CDATA[
                ${await fetchMarkdownHTML(
                  `/cdn/v1/blog/${post.path}?transform=format:html,sanitize`,
                )}
              ]]>
            </description>
          </item>
        `,
          )
          .join('')}
      </channel>
    </rss>
  `;
}
```

---

### 8️⃣ Open Graph 메타 태그용 요약 추출

```
?transform=extractMeta,format:json
```

**결과:** Front-matter에서 OG 태그 정보 추출

**사용 시나리오:**

```tsx
// Next.js Metadata API
export async function generateMetadata({ params }) {
  const response = await fetch(
    `/cdn/v1/blog/${params.slug}.md?transform=extractMeta,format:json`,
  );
  const { metadata } = await response.json();

  return {
    title: metadata.title,
    description: metadata.description,
    openGraph: {
      title: metadata.title,
      description: metadata.description,
      images: metadata.coverImage,
    },
  };
}
```

---

### 9️⃣ GitHub README 렌더링

```
?transform=format:html,theme:github,sanitize
```

**결과:** GitHub 스타일 README.md

**사용 시나리오:**

```html
<!-- 오픈소스 프로젝트 README 뷰어 -->
<div class="readme-container">
  <iframe
    src="/cdn/v1/repos/project/README.md?transform=format:html,theme:github,sanitize"
    width="100%"
    height="100%"
    frameborder="0"
  ></iframe>
</div>
```

---

### 🔟 기술 문서 포털

```
?transform=format:html,theme:default,sanitize
```

**결과:** 정제된 기술 문서 HTML

**사용 시나리오:**

```tsx
// 문서 포털 페이지
function DocPage({ docPath }) {
  return (
    <DocsLayout>
      <DocContent
        src={`/cdn/v1/docs/${docPath}.md?transform=format:html,theme:default,sanitize`}
      />
      <TableOfContents docPath={docPath} />
    </DocsLayout>
  );
}
```

---

## 파라미터 형식 규칙

### ✅ 유효한 형식

```
✅ ?transform=format:html
✅ ?transform=format:html,sanitize
✅ ?transform=extractMeta,format:json
✅ ?transform=format:html,theme:github,sanitize
```

### ❌ 잘못된 형식

```
❌ ?transform=format=html          (= 대신 : 사용)
❌ ?transform=format:html&sanitize  (& 대신 , 사용)
❌ ?transform=sanitize:true         (boolean은 값 없이 키만)
❌ ?format=html                     (transform 파라미터 내에 포함)
```

---

## 에러 처리

### 잘못된 파라미터

```
?transform=format:invalid  → 무시됨 (기본값 html 사용)
?transform=theme:invalid   → 무시됨 (기본값 default 사용)
```

### 지원하지 않는 포맷

```
?transform=format:pdf      → 무시됨 (Markdown은 PDF 변환 미지원)
```

### 없는 파일

```
/cdn/v1/docs/nonexistent.md → 404 Not Found
```

---

## 성능 최적화 팁

### 1. 캐싱 전략

```
Cache-Control: public, max-age=2592000, immutable
```

- 30일 캐싱
- 브라우저 및 CDN 캐시 활용
- Markdown 콘텐츠는 자주 변경되지 않으므로 긴 캐시 유효 기간 권장

### 2. 메타데이터 미리 로드

```typescript
// 페이지 목록 로딩 시 메타데이터만 미리 가져오기
const metadataPromises = paths.map((path) =>
  fetch(`/cdn/v1/docs/${path}?transform=extractMeta,format:json`),
);
```

### 3. 테마 선택 가이드

| 용도      | 권장 테마 | 이유                                  |
| --------- | --------- | ------------------------------------- |
| 기술 문서 | `github`  | 익숙한 스타일, 코드 하이라이팅 최적화 |
| 블로그    | `default` | 깔끔한 독서 경험                      |
| 다크 모드 | `dark`    | 눈의 피로 감소                        |

---

## 추가 리소스

- [Markdown Integration Guide](./MARKDOWN_INTEGRATION_GUIDE.md)
- [CDN Transform Reference](./CDN_TRANSFORM_REFERENCE.md)
- [Image-Proxy Documentation](./README.md)

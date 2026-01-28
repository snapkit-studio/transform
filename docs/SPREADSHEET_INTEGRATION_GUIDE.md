# 📊 Spreadsheet Transform 통합 가이드

Snapkit CDN의 Spreadsheet Transform 기능을 프로젝트에 통합하는 완벽 가이드

---

## 📋 목차

- [개요](#개요)
- [빠른 시작](#빠른-시작)
- [프론트엔드 통합](#프론트엔드-통합)
- [일반적인 사용 패턴](#일반적인-사용-패턴)
- [고급 기능](#고급-기능)
- [성능 최적화](#성능-최적화)
- [에러 처리](#에러-처리)
- [트러블슈팅](#트러블슈팅)

---

## 개요

### 주요 기능

Snapkit Spreadsheet Transform은 CSV 및 Excel 파일을 실시간으로 JSON으로 변환하여 제공합니다.

**핵심 기능:**

1. 📄 **JSON 변환** - CSV/Excel → JSON 실시간 변환
2. 🎯 **헤더 추출** - 컬럼 이름만 빠르게 조회
3. 📑 **시트 선택** - Excel 파일의 특정 시트 지정
4. 📊 **페이지네이션** - 대용량 파일 처리
5. 🔍 **컬럼 필터** - 필요한 컬럼만 선택
6. 🔄 **타입 변환** - 문자열 → 숫자/불리언/날짜 자동 변환

### 지원 포맷

- **입력:** `.csv`, `.xlsx`, `.xls`
- **출력:** `application/json`

---

## 빠른 시작

### 1️⃣ S3에 파일 업로드

```typescript
// 파일 업로드 예시
const file = document.getElementById('fileInput').files[0];
const formData = new FormData();
formData.append('file', file);

const response = await fetch('/api/upload', {
  method: 'POST',
  body: formData,
});

const { url } = await response.json();
// url: "https://cdn.snapkit.com/spreadsheet/myorg/data.csv"
```

### 2️⃣ JSON으로 변환하여 사용

```typescript
// JSON 변환
const response = await fetch(`${url}?transform=format:json`);
const result = await response.json();

console.log(result);
// {
//   "sheet": "Sheet1",
//   "totalRows": 100,
//   "headers": ["name", "email", "age"],
//   "data": [...]
// }
```

---

## 프론트엔드 통합

### React 통합

#### 기본 사용

```tsx
import { useState, useEffect } from 'react';

interface SpreadsheetData {
  sheet: string;
  totalRows: number;
  headers: string[];
  data: Record<string, unknown>[];
}

function SpreadsheetViewer({ url }: { url: string }) {
  const [data, setData] = useState<SpreadsheetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch(`${url}?transform=format:json`);
        if (!response.ok) throw new Error('Failed to load spreadsheet');

        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [url]);

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  if (!data) return null;

  return (
    <div>
      <h2>{data.sheet}</h2>
      <p>Total Rows: {data.totalRows}</p>

      <table>
        <thead>
          <tr>
            {data.headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.data.map((row, idx) => (
            <tr key={idx}>
              {data.headers.map((header) => (
                <td key={header}>{String(row[header] ?? '')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

#### Custom Hook 패턴

```tsx
// hooks/useSpreadsheet.ts
import { useState, useEffect } from 'react';

interface UseSpreadsheetOptions {
  url: string;
  sheet?: string | number;
  columns?: string;
  page?: number;
  limit?: number;
  autoType?: boolean;
  skipEmptyRows?: boolean;
}

export function useSpreadsheet(options: UseSpreadsheetOptions) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      const params = new URLSearchParams();
      params.append('transform', buildTransform(options));

      try {
        const response = await fetch(`${options.url}?${params}`);
        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [options.url, options.sheet, options.columns, options.page]);

  return { data, loading, error };
}

function buildTransform(options: UseSpreadsheetOptions): string {
  const parts = ['format:json'];

  if (options.sheet !== undefined) parts.push(`sheet:${options.sheet}`);
  if (options.columns) parts.push(`columns:${options.columns}`);
  if (options.page) parts.push(`page:${options.page}`);
  if (options.limit) parts.push(`limit:${options.limit}`);
  if (options.autoType) parts.push('autoType');
  if (options.skipEmptyRows) parts.push('skipEmptyRows');

  return parts.join(',');
}

// 사용 예시
function MyComponent() {
  const { data, loading, error } = useSpreadsheet({
    url: 'https://cdn.snapkit.com/spreadsheet/myorg/data.csv',
    columns: 'name|email',
    autoType: true,
    skipEmptyRows: true,
  });

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error!</div>;

  return <div>{/* render data */}</div>;
}
```

#### 페이지네이션 컴포넌트

```tsx
import { useState } from 'react';

function PaginatedSpreadsheet({ url }: { url: string }) {
  const [page, setPage] = useState(1);
  const limit = 50;

  const { data, loading } = useSpreadsheet({
    url,
    page,
    limit,
    autoType: true,
    skipEmptyRows: true,
  });

  if (loading) return <div>Loading...</div>;
  if (!data) return null;

  const { pagination } = data;

  return (
    <div>
      <table>{/* 테이블 렌더링 */}</table>

      <div className="pagination">
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page === 1}
        >
          Previous
        </button>

        <span>
          Page {pagination.page} of {pagination.totalPages}
        </span>

        <button
          onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
          disabled={page === pagination.totalPages}
        >
          Next
        </button>
      </div>
    </div>
  );
}
```

---

### Next.js 통합

#### App Router (Server Component)

```tsx
// app/spreadsheet/page.tsx
interface PageProps {
  searchParams: { url?: string };
}

export default async function SpreadsheetPage({ searchParams }: PageProps) {
  const { url } = searchParams;

  if (!url) {
    return <div>No spreadsheet URL provided</div>;
  }

  // 서버에서 직접 fetch
  const response = await fetch(`${url}?transform=format:json,autoType`);
  const data = await response.json();

  return (
    <div>
      <h1>{data.sheet}</h1>
      <table>
        <thead>
          <tr>
            {data.headers.map((header: string) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.data.map((row: Record<string, any>, idx: number) => (
            <tr key={idx}>
              {data.headers.map((header: string) => (
                <td key={header}>{String(row[header] ?? '')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

#### API Route

```tsx
// app/api/spreadsheet/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const url = searchParams.get('url');
  const sheet = searchParams.get('sheet') || '0';
  const columns = searchParams.get('columns');

  if (!url) {
    return NextResponse.json({ error: 'URL required' }, { status: 400 });
  }

  const transform = ['format:json', `sheet:${sheet}`];
  if (columns) transform.push(`columns:${columns}`);

  const response = await fetch(`${url}?transform=${transform.join(',')}`);
  const data = await response.json();

  return NextResponse.json(data);
}

// 사용
// GET /api/spreadsheet?url=https://...&sheet=0&columns=name|email
```

---

### Vue 3 통합

```vue
<template>
  <div v-if="loading">Loading...</div>
  <div v-else-if="error">Error: {{ error }}</div>
  <div v-else-if="data">
    <h2>{{ data.sheet }}</h2>
    <table>
      <thead>
        <tr>
          <th v-for="header in data.headers" :key="header">
            {{ header }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, idx) in data.data" :key="idx">
          <td v-for="header in data.headers" :key="header">
            {{ row[header] }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';

const props = defineProps<{
  url: string;
}>();

const data = ref(null);
const loading = ref(true);
const error = ref(null);

onMounted(async () => {
  try {
    const response = await fetch(`${props.url}?transform=format:json`);
    data.value = await response.json();
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
});
</script>
```

---

## 일반적인 사용 패턴

### 패턴 1: 파일 업로드 후 미리보기

```tsx
function FileUploader() {
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);

  async function handleUpload(file: File) {
    // 1. S3에 업로드
    const formData = new FormData();
    formData.append('file', file);
    const uploadRes = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });
    const { url } = await uploadRes.json();
    setFileUrl(url);

    // 2. 헤더만 먼저 조회 (빠름)
    const headersRes = await fetch(`${url}?transform=headersOnly`);
    const { headers } = await headersRes.json();
    setHeaders(headers);
  }

  return (
    <div>
      <input
        type="file"
        accept=".csv,.xlsx,.xls"
        onChange={(e) => handleUpload(e.target.files[0])}
      />

      {headers.length > 0 && (
        <div>
          <h3>발견된 컬럼:</h3>
          <ul>
            {headers.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
      )}

      {fileUrl && <SpreadsheetViewer url={fileUrl} />}
    </div>
  );
}
```

---

### 패턴 2: 컬럼 매핑 UI

```tsx
function ColumnMapper({
  spreadsheetUrl,
  targetFields,
}: {
  spreadsheetUrl: string;
  targetFields: string[];
}) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  useEffect(() => {
    async function loadHeaders() {
      const response = await fetch(`${spreadsheetUrl}?transform=headersOnly`);
      const { headers } = await response.json();
      setHeaders(headers);
    }
    loadHeaders();
  }, [spreadsheetUrl]);

  async function handleImport() {
    // 선택된 컬럼만 가져오기
    const selectedColumns = Object.values(mapping).join('|');
    const response = await fetch(
      `${spreadsheetUrl}?transform=columns:${selectedColumns},autoType`,
    );
    const { data } = await response.json();

    // 데이터 import
    await importData(data, mapping);
  }

  return (
    <div>
      <h3>컬럼 매핑</h3>
      {targetFields.map((field) => (
        <div key={field}>
          <label>{field}:</label>
          <select
            onChange={(e) =>
              setMapping({ ...mapping, [field]: e.target.value })
            }
          >
            <option value="">선택하세요</option>
            {headers.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </div>
      ))}

      <button onClick={handleImport}>Import</button>
    </div>
  );
}
```

---

### 패턴 3: 차트 데이터 로드

```tsx
import { Line } from 'react-chartjs-2';

function SalesChart({ csvUrl }: { csvUrl: string }) {
  const { data } = useSpreadsheet({
    url: csvUrl,
    columns: 'month|revenue|cost',
    autoType: true,
    skipEmptyRows: true,
  });

  if (!data) return null;

  const chartData = {
    labels: data.data.map((row) => row.month),
    datasets: [
      {
        label: '매출',
        data: data.data.map((row) => row.revenue),
        borderColor: 'rgb(75, 192, 192)',
      },
      {
        label: '비용',
        data: data.data.map((row) => row.cost),
        borderColor: 'rgb(255, 99, 132)',
      },
    ],
  };

  return <Line data={chartData} />;
}
```

---

### 패턴 4: 무한 스크롤

```tsx
import { useInfiniteQuery } from '@tanstack/react-query';

function InfiniteSpreadsheet({ url }: { url: string }) {
  const fetchPage = async ({ pageParam = 1 }) => {
    const response = await fetch(
      `${url}?transform=page:${pageParam},limit:50,autoType`,
    );
    return response.json();
  };

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['spreadsheet', url],
      queryFn: fetchPage,
      getNextPageParam: (lastPage) => {
        const { pagination } = lastPage;
        return pagination.page < pagination.totalPages
          ? pagination.page + 1
          : undefined;
      },
    });

  return (
    <div>
      {data?.pages.map((page, i) => (
        <div key={i}>
          {page.data.map((row, idx) => (
            <div key={idx}>{/* 행 렌더링 */}</div>
          ))}
        </div>
      ))}

      {hasNextPage && (
        <button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
          {isFetchingNextPage ? 'Loading...' : 'Load More'}
        </button>
      )}
    </div>
  );
}
```

---

## 고급 기능

### 1️⃣ 복합 필터링

```typescript
// 특정 시트 + 범위 + 컬럼 선택 + 페이지네이션
const url = buildSpreadsheetUrl({
  baseUrl: 'https://cdn.snapkit.com/spreadsheet/org/sales.xlsx',
  transform: {
    sheet: 'Q1_Sales',
    range: 'A1:F1000',
    columns: 'date|product|amount',
    page: 1,
    limit: 100,
    autoType: true,
    skipEmptyRows: true,
  },
});

function buildSpreadsheetUrl(options) {
  const { baseUrl, transform } = options;
  const parts = ['format:json'];

  if (transform.sheet) parts.push(`sheet:${transform.sheet}`);
  if (transform.range) parts.push(`range:${transform.range}`);
  if (transform.columns) parts.push(`columns:${transform.columns}`);
  if (transform.page) parts.push(`page:${transform.page}`);
  if (transform.limit) parts.push(`limit:${transform.limit}`);
  if (transform.autoType) parts.push('autoType');
  if (transform.skipEmptyRows) parts.push('skipEmptyRows');

  return `${baseUrl}?transform=${parts.join(',')}`;
}
```

---

### 2️⃣ 타입 안전성 (TypeScript)

```typescript
// types/spreadsheet.ts
export interface SpreadsheetResponse<T = Record<string, unknown>> {
  sheet: string;
  totalRows: number;
  pagination?: {
    page: number;
    limit: number;
    totalPages: number;
  };
  headers: string[];
  data: T[];
}

// 특정 데이터 스키마 정의
interface UserRow {
  name: string;
  email: string;
  age: number;
  active: boolean;
}

// 타입 안전한 fetch
async function fetchUsers(url: string): Promise<SpreadsheetResponse<UserRow>> {
  const response = await fetch(`${url}?transform=format:json,autoType`);
  return response.json();
}

// 사용
const { data } = await fetchUsers(csvUrl);
data.forEach((user) => {
  console.log(user.name); // ✅ 타입 체크
  console.log(user.email); // ✅ 타입 체크
});
```

---

### 3️⃣ 캐싱 전략

```typescript
// React Query로 캐싱
import { useQuery } from '@tanstack/react-query';

function useSpreadsheetData(url: string, columns?: string) {
  return useQuery({
    queryKey: ['spreadsheet', url, columns],
    queryFn: async () => {
      const transform = columns
        ? `format:json,columns:${columns},autoType`
        : 'format:json,autoType';

      const response = await fetch(`${url}?transform=${transform}`);
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5분
    cacheTime: 30 * 60 * 1000, // 30분
  });
}
```

---

## 성능 최적화

### 1️⃣ 필요한 데이터만 로드

```typescript
// ❌ 나쁜 예: 모든 데이터 로드
const response = await fetch(`${url}?transform=format:json`);

// ✅ 좋은 예: 필요한 컬럼만
const response = await fetch(
  `${url}?transform=format:json,columns:id|name|email`,
);
```

---

### 2️⃣ 점진적 로딩

```typescript
// 1단계: 헤더만 먼저 (매우 빠름)
const headersRes = await fetch(`${url}?transform=headersOnly`);
const { headers } = await headersRes.json();

// 2단계: 첫 페이지만 (빠름)
const firstPageRes = await fetch(`${url}?transform=page:1,limit:20`);
const firstPage = await firstPageRes.json();

// 3단계: 사용자가 요청할 때 더 로드
```

---

### 3️⃣ 서버 사이드 캐싱

```typescript
// Next.js API Route에서 캐싱
export async function GET(request: NextRequest) {
  const { url } = Object.fromEntries(request.nextUrl.searchParams);

  const response = await fetch(`${url}?transform=format:json`, {
    next: { revalidate: 300 }, // 5분 캐싱
  });

  const data = await response.json();
  return NextResponse.json(data);
}
```

---

## 에러 처리

### 일반적인 에러 처리

```typescript
async function loadSpreadsheet(url: string) {
  try {
    const response = await fetch(`${url}?transform=format:json`);

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('파일을 찾을 수 없습니다');
      }
      if (response.status === 400) {
        throw new Error('잘못된 변환 파라미터입니다');
      }
      if (response.status === 504) {
        throw new Error('파일이 너무 커서 처리할 수 없습니다');
      }

      throw new Error('파일을 로드할 수 없습니다');
    }

    return await response.json();
  } catch (error) {
    console.error('Spreadsheet load error:', error);
    throw error;
  }
}
```

---

### React Error Boundary

```tsx
import { ErrorBoundary } from 'react-error-boundary';

function ErrorFallback({ error, resetErrorBoundary }) {
  return (
    <div role="alert">
      <h2>스프레드시트 로드 실패</h2>
      <pre>{error.message}</pre>
      <button onClick={resetErrorBoundary}>다시 시도</button>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <SpreadsheetViewer url={spreadsheetUrl} />
    </ErrorBoundary>
  );
}
```

---

## 트러블슈팅

### 문제: 타임아웃 발생

**해결책:**

```typescript
// 1. 범위 제한
?transform=range:A1:D1000

// 2. 페이지네이션
?transform=page:1,limit:100

// 3. 컬럼 제한
?transform=columns:id|name|email
```

---

### 문제: 데이터 타입이 모두 문자열

**해결책:**

```typescript
// autoType 추가
?transform=format:json,autoType
```

---

### 문제: 빈 데이터 반환

**확인 사항:**

1. 시트 인덱스가 올바른지 확인
2. headerRow가 올바른지 확인
3. range가 올바른지 확인

```typescript
// 디버깅: 헤더만 먼저 확인
const { headers } = await fetch(`${url}?transform=headersOnly`).then((r) =>
  r.json(),
);
console.log('발견된 헤더:', headers);
```

---

## 관련 문서

- [📖 Spreadsheet Transform Reference](./SPREADSHEET_TRANSFORM_REFERENCE.md)
- [🔗 Snapkit 공식 문서](https://snapkit.studio/docs)

---

**마지막 업데이트:** 2025-01-07

# 📊 Snapkit Spreadsheet Transform 파라미터 완벽 가이드

CSV 및 Excel 파일을 JSON으로 변환하고 데이터를 추출하기 위한 Transform 파라미터 레퍼런스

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
- 컬럼 선택은 **파이프(|)**로 구분

**예시:**

```
?transform=format:json,sheet:0,page:1,limit:100,columns:name|email,autoType
           └────┬───┘ └──┬─┘ └─┬─┘ └───┬──┘ └──────┬──────┘ └──┬──┘
             포맷    시트  페이지  행수    컬럼선택     타입변환
```

---

## 지원 포맷

### 입력 포맷

```
csv, xls, xlsx
```

**✅ 완전 지원:**

- `.csv` - CSV (Comma-Separated Values)
- `.xlsx` - Excel 2007+ (Office Open XML)
- `.xls` - Excel 97-2003

### 출력 포맷

| 포맷   | MIME Type                                                           | 설명                       |
| ------ | ------------------------------------------------------------------- | -------------------------- |
| `json` | `application/json`                                                  | JSON 형식 (기본값)         |
| `csv`  | `text/csv`                                                          | CSV 원본 반환              |
| `xlsx` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | Excel 원본 반환            |
| `auto` | -                                                                   | Accept 헤더 기반 자동 선택 |

---

## 전체 파라미터 목록

| 카테고리   | 파라미터        | 타입          | 값/범위                       | 기본값 | 설명                  |
| ---------- | --------------- | ------------- | ----------------------------- | ------ | --------------------- |
| **출력**   | `format`        | string        | `json`, `csv`, `xlsx`, `auto` | `json` | 출력 포맷             |
| **시트**   | `sheet`         | string/number | 시트 이름 또는 인덱스 (0부터) | 0      | 읽을 시트 선택        |
| **범위**   | `range`         | string        | Excel 범위 (예: `A1:D10`)     | 전체   | 셀 범위 지정          |
|            | `headerRow`     | number        | 1+                            | 1      | 헤더 행 위치          |
| **컬럼**   | `columns`       | string        | 파이프 구분 (예: `A\|C\|E`)   | 전체   | 특정 컬럼만 선택      |
| **데이터** | `headersOnly`   | boolean       | -                             | false  | 헤더만 추출           |
|            | `autoType`      | boolean       | -                             | false  | 데이터 타입 자동 변환 |
|            | `skipEmptyRows` | boolean       | -                             | false  | 빈 행 자동 제거       |
| **페이징** | `page`          | number        | 1+                            | -      | 페이지 번호           |
|            | `limit`         | number        | 1+                            | 100    | 페이지당 행 수        |

---

## 파라미터 상세 설명

### 출력 포맷

#### `format` - 출력 포맷

- **타입:** string
- **값:** `json`, `csv`, `xlsx`, `auto`
- **기본값:** `json`
- **동작:** 데이터 변환 방식 지정

```javascript
// JSON 변환 (기본값)
?transform=format:json
// → { "sheet": "Sheet1", "headers": [...], "data": [...] }

// CSV 원본 반환
?transform=format:csv
// → 원본 CSV 파일

// Excel 원본 반환
?transform=format:xlsx
// → 원본 Excel 파일
```

---

### 시트 선택

#### `sheet` - 시트 지정

- **타입:** string | number
- **값:** 시트 이름 또는 인덱스 (0부터 시작)
- **기본값:** 0 (첫 번째 시트)
- **동작:** Excel 파일의 특정 시트 선택

```javascript
// 인덱스로 선택 (0부터 시작)
?transform=sheet:0
// → 첫 번째 시트

// 시트 이름으로 선택
?transform=sheet:Sheet1
// → "Sheet1" 이름의 시트

// 여러 시트가 있는 경우
?transform=sheet:2
// → 세 번째 시트
```

---

### 범위 지정

#### `range` - 셀 범위

- **타입:** string
- **값:** Excel 범위 표기법 (예: `A1:D10`, `B2:E20`)
- **기본값:** 전체 범위
- **동작:** 특정 셀 범위만 추출

```javascript
// A1부터 D10까지
?transform=range:A1:D10
// → A, B, C, D 컬럼의 1~10행

// 단일 셀
?transform=range:A1
// → A1 셀만

// 시작 범위만 지정
?transform=range:B2
// → B2부터 끝까지
```

#### `headerRow` - 헤더 행 위치

- **타입:** number
- **값:** 1 이상
- **기본값:** 1
- **동작:** 헤더가 있는 행 번호 지정

```javascript
// 첫 번째 행이 헤더 (기본값)
?transform=headerRow:1

// 두 번째 행이 헤더
?transform=headerRow:2
// → 1행은 무시하고 2행을 헤더로 사용

// 세 번째 행이 헤더
?transform=headerRow:3
```

---

### 컬럼 선택

#### `columns` - 특정 컬럼 선택

- **타입:** string
- **값:** 파이프(|) 구분 컬럼명 또는 알파벳
- **기본값:** 전체 컬럼
- **동작:** 필요한 컬럼만 추출

**⚠️ 중요:** 컬럼은 **파이프(|)**로 구분합니다. 콤마는 파라미터 구분자이므로 사용할 수 없습니다.

```javascript
// 알파벳으로 선택
?transform=columns:A|C|E
// → A, C, E 컬럼만

// 헤더 이름으로 선택
?transform=columns:name|email|phone
// → name, email, phone 컬럼만

// 단일 컬럼
?transform=columns:A
// → A 컬럼만
```

---

### 데이터 처리

#### `headersOnly` - 헤더만 추출

- **타입:** boolean
- **기본값:** false
- **동작:** 컬럼 이름만 반환하고 데이터는 제외

```javascript
?transform=headersOnly

// 응답 예시
{
  "sheet": "Sheet1",
  "totalRows": 0,
  "headers": ["name", "email", "age"],
  "data": []
}
```

#### `autoType` - 데이터 타입 자동 변환

- **타입:** boolean
- **기본값:** false
- **동작:** 문자열을 적절한 타입으로 자동 변환

```javascript
?transform=autoType

// 변환 예시
"123"       → 123 (number)
"true"      → true (boolean)
"false"     → false (boolean)
"3.14"      → 3.14 (number)
"2024-01-01" → "2024-01-01T00:00:00.000Z" (ISO date)
""          → null
```

#### `skipEmptyRows` - 빈 행 제거

- **타입:** boolean
- **기본값:** false
- **동작:** 모든 셀이 비어있는 행 자동 제거

```javascript
?transform=skipEmptyRows

// 원본 데이터
Row 1: { name: "Alice", email: "alice@example.com" }
Row 2: { name: null, email: null }  ← 빈 행
Row 3: { name: "Bob", email: "bob@example.com" }

// 변환 후
Row 1: { name: "Alice", email: "alice@example.com" }
Row 2: { name: "Bob", email: "bob@example.com" }
```

---

### 페이지네이션

#### `page` - 페이지 번호

- **타입:** number
- **값:** 1 이상
- **기본값:** 없음 (전체 데이터 반환)
- **동작:** 특정 페이지의 데이터만 반환

#### `limit` - 페이지당 행 수

- **타입:** number
- **값:** 1 이상
- **기본값:** 100
- **동작:** 한 페이지에 포함할 행 개수 지정

```javascript
// 1페이지, 100개씩
?transform=page:1,limit:100

// 응답 예시
{
  "sheet": "Sheet1",
  "totalRows": 523,
  "pagination": {
    "page": 1,
    "limit": 100,
    "totalPages": 6
  },
  "headers": ["name", "email"],
  "data": [/* 100개 행 */]
}

// 2페이지, 50개씩
?transform=page:2,limit:50
// → 51번째부터 100번째 행
```

---

## 실제 사용 사례

### 1️⃣ 기본 JSON 변환

```
?transform=format:json
```

**결과:**

```json
{
  "sheet": "Sheet1",
  "totalRows": 3,
  "headers": ["name", "email", "age"],
  "data": [
    { "name": "Alice", "email": "alice@example.com", "age": "30" },
    { "name": "Bob", "email": "bob@example.com", "age": "25" },
    { "name": "Charlie", "email": "charlie@example.com", "age": "35" }
  ]
}
```

**사용 시나리오:**

- CSV 파일을 JSON API 응답으로 사용
- Excel 데이터를 프론트엔드에서 표시

```jsx
// React 예시
const response = await fetch(
  `https://cdn.snapkit.com/spreadsheet/org/data.csv?transform=format:json`,
);
const { data } = await response.json();

return (
  <table>
    {data.map((row) => (
      <tr key={row.name}>
        <td>{row.name}</td>
        <td>{row.email}</td>
      </tr>
    ))}
  </table>
);
```

---

### 2️⃣ 헤더만 추출 (스키마 확인)

```
?transform=headersOnly
```

**결과:**

```json
{
  "sheet": "Sheet1",
  "totalRows": 0,
  "headers": ["name", "email", "age", "city"],
  "data": []
}
```

**사용 시나리오:**

- 파일 업로드 후 컬럼 구조 확인
- 데이터 매핑 UI 구성

```typescript
// TypeScript 예시
const response = await fetch(`${csvUrl}?transform=headersOnly`);
const { headers } = await response.json();

// 사용자에게 컬럼 매핑 UI 표시
headers.forEach((header) => {
  console.log(`컬럼 발견: ${header}`);
});
```

---

### 3️⃣ 특정 시트 + 페이지네이션

```
?transform=sheet:Sheet2,format:json,page:1,limit:50
```

**결과:**

```json
{
  "sheet": "Sheet2",
  "totalRows": 523,
  "pagination": {
    "page": 1,
    "limit": 50,
    "totalPages": 11
  },
  "headers": ["product", "price", "stock"],
  "data": [
    /* 50개 행 */
  ]
}
```

**사용 시나리오:**

- 대용량 Excel 파일의 특정 시트 읽기
- 서버 부하 방지를 위한 페이지네이션

```javascript
// 페이지네이션 예시
async function loadPage(page) {
  const response = await fetch(
    `${excelUrl}?transform=sheet:Sheet2,page:${page},limit:50`,
  );
  const result = await response.json();

  console.log(
    `총 ${result.totalRows}개 중 ${page}/${result.pagination.totalPages} 페이지`,
  );
  return result.data;
}
```

---

### 4️⃣ 특정 컬럼만 선택 + 타입 변환

```
?transform=columns:name|email,autoType,skipEmptyRows
```

**결과:**

```json
{
  "sheet": "Sheet1",
  "totalRows": 2,
  "headers": ["name", "email"],
  "data": [
    { "name": "Alice", "email": "alice@example.com" },
    { "name": "Bob", "email": "bob@example.com" }
  ]
}
```

**사용 시나리오:**

- 필요한 컬럼만 추출하여 네트워크 절약
- 빈 행 제거로 데이터 품질 향상

```jsx
// 사용자 목록만 추출
const response = await fetch(
  `${csvUrl}?transform=columns:name|email,skipEmptyRows`,
);
const { data: users } = await response.json();
```

---

### 5️⃣ 셀 범위 지정 + 헤더 행 변경

```
?transform=range:A2:D100,headerRow:2
```

**결과:**

- A2부터 D100까지의 범위만 읽기
- 2행을 헤더로 사용

**사용 시나리오:**

- 첫 행이 제목이고 2행이 실제 헤더인 경우
- 특정 영역만 추출

---

### 6️⃣ 복합 쿼리 (실무 시나리오)

```
?transform=sheet:Sales,range:A1:F1000,headerRow:1,columns:date|product|amount,page:1,limit:100,autoType,skipEmptyRows
```

**동작:**

1. "Sales" 시트 선택
2. A1:F1000 범위만 읽기
3. 1행을 헤더로 사용
4. date, product, amount 컬럼만 선택
5. 1페이지, 100개씩 반환
6. 데이터 타입 자동 변환
7. 빈 행 제거

**사용 시나리오:**

- 영업 데이터 분석 대시보드
- 특정 기간/제품의 매출 데이터만 추출

---

### 7️⃣ 데이터 임포트 검증

```
?transform=headersOnly,sheet:0
```

**사용 시나리오:**

1. 사용자가 CSV/Excel 업로드
2. 헤더만 추출하여 스키마 검증
3. 필수 컬럼 존재 여부 확인

```typescript
// 검증 예시
const requiredColumns = ['name', 'email'];
const response = await fetch(`${uploadedFileUrl}?transform=headersOnly`);
const { headers } = await response.json();

const isValid = requiredColumns.every((col) => headers.includes(col));
if (!isValid) {
  throw new Error('필수 컬럼이 누락되었습니다');
}
```

---

### 8️⃣ 대시보드 차트 데이터

```
?transform=columns:month|revenue|cost,autoType,skipEmptyRows
```

**사용 시나리오:**

- 월별 매출/비용 데이터 추출
- 차트 라이브러리에 바로 사용

```javascript
// Chart.js 예시
const response = await fetch(
  `${excelUrl}?transform=columns:month|revenue|cost,autoType`,
);
const { data } = await response.json();

const chartData = {
  labels: data.map((row) => row.month),
  datasets: [
    {
      label: '매출',
      data: data.map((row) => row.revenue),
    },
    {
      label: '비용',
      data: data.map((row) => row.cost),
    },
  ],
};
```

---

### 9️⃣ 모바일 앱 데이터 로드 (최적화)

```
?transform=page:1,limit:20,columns:title|summary,skipEmptyRows
```

**사용 시나리오:**

- 모바일에서 최소한의 데이터만 로드
- 무한 스크롤 구현

```javascript
// 무한 스크롤
let currentPage = 1;

async function loadMore() {
  const response = await fetch(
    `${csvUrl}?transform=page:${currentPage},limit:20,columns:title|summary`,
  );
  const result = await response.json();

  appendToList(result.data);
  currentPage++;

  if (currentPage > result.pagination.totalPages) {
    hideLoadMoreButton();
  }
}
```

---

### 🔟 서버 사이드 데이터 처리

```
?transform=format:json,autoType,skipEmptyRows
```

**사용 시나리오:**

- CSV 파일을 데이터베이스에 import
- 타입이 올바르게 변환되어 있어 바로 사용 가능

```python
# Python 예시
import requests

response = requests.get(f"{csv_url}?transform=format:json,autoType")
result = response.json()

for row in result['data']:
    # 타입이 이미 변환되어 있음
    db.insert({
        'name': row['name'],  # string
        'age': row['age'],    # number
        'active': row['active']  # boolean
    })
```

---

## 파라미터 형식 규칙

### ✅ 올바른 형식

```
# Boolean 파라미터
?transform=headersOnly
?transform=autoType,skipEmptyRows

# Key:Value 파라미터
?transform=sheet:0
?transform=format:json

# 컬럼 선택 (파이프 구분)
?transform=columns:A|C|E
?transform=columns:name|email

# 복합 쿼리
?transform=format:json,sheet:Sheet1,page:1,limit:100,columns:name|email,autoType
```

### ❌ 잘못된 형식

```
# 컬럼 선택에 콤마 사용 (잘못됨)
?transform=columns:A,C,E  # ❌ 콤마는 파라미터 구분자

# 공백 포함 (잘못됨)
?transform=columns: A | C | E  # ❌ 공백 제거 필요

# 잘못된 범위
?transform=range:  # ❌ 값 없음
?transform=page:0  # ❌ 페이지는 1부터 시작
```

---

## 성능 최적화 팁

### 1️⃣ 필요한 컬럼만 선택

```javascript
// ❌ 나쁜 예
?transform=format:json
// → 모든 컬럼 로드

// ✅ 좋은 예
?transform=columns:id|name|email
// → 필요한 3개 컬럼만 로드
```

### 2️⃣ 페이지네이션 사용

```javascript
// ❌ 나쁜 예
?transform=format:json
// → 10만 행 전체 로드

// ✅ 좋은 예
?transform=page:1,limit:100
// → 100개씩 나눠서 로드
```

### 3️⃣ 빈 행 제거

```javascript
// ✅ 좋은 예
?transform=skipEmptyRows
// → 불필요한 빈 행 제거로 데이터 크기 감소
```

### 4️⃣ 헤더만 먼저 확인

```javascript
// 1단계: 헤더만 조회 (빠름)
?transform=headersOnly

// 2단계: 필요한 컬럼만 선택
?transform=columns:name|email
```

### 5️⃣ 범위 지정

```javascript
// ❌ 나쁜 예
?transform=format:json
// → 전체 100만 행 읽기 시도

// ✅ 좋은 예
?transform=range:A1:D1000
// → 필요한 범위만 읽기
```

---

## 트러블슈팅

### ❓ 데이터가 비어있음

**증상:**

```json
{
  "data": []
}
```

**원인 및 해결:**

1. **잘못된 시트 선택**

   ```
   ?transform=sheet:10  # ❌ 시트가 10개 미만
   ?transform=sheet:0   # ✅ 첫 번째 시트
   ```

2. **잘못된 헤더 행**

   ```
   ?transform=headerRow:10  # ❌ 데이터가 10행 이전에만 있음
   ?transform=headerRow:1   # ✅ 올바른 헤더 행
   ```

3. **skipEmptyRows로 모든 행 제거**
   ```
   ?transform=skipEmptyRows  # 모든 행이 비어있을 수 있음
   ```

---

### ❓ 컬럼 선택이 작동하지 않음

**증상:**
모든 컬럼이 반환됨

**원인 및 해결:**

```
# ❌ 잘못됨 (콤마 사용)
?transform=columns:A,C,E

# ✅ 올바름 (파이프 사용)
?transform=columns:A|C|E
```

---

### ❓ 페이지네이션이 작동하지 않음

**원인 및 해결:**

```
# ❌ page만 지정 (limit 필요)
?transform=page:1

# ✅ page와 limit 모두 지정
?transform=page:1,limit:100
```

---

### ❓ 타입 변환이 작동하지 않음

**증상:**
모든 값이 문자열로 반환됨

**원인 및 해결:**

```
# ❌ autoType 없음
?transform=format:json

# ✅ autoType 추가
?transform=format:json,autoType
```

---

### ❓ 404 에러 발생

**원인:**

- 파일이 S3에 없음
- 경로가 잘못됨

**해결:**

1. S3에 파일이 업로드되었는지 확인
2. 경로가 올바른지 확인
   ```
   https://cdn.snapkit.com/spreadsheet/{organization}/{path}
   ```

---

### ❓ 타임아웃 에러

**원인:**
대용량 파일 처리 시간 초과 (60초 제한)

**해결:**

1. **범위 지정**

   ```
   ?transform=range:A1:D1000
   ```

2. **페이지네이션**

   ```
   ?transform=page:1,limit:100
   ```

3. **필요한 컬럼만**
   ```
   ?transform=columns:id|name
   ```

---

## 제한사항

- **파일 크기:** 최대 20MB
- **최대 행 수:** 100,000행
- **최대 컬럼 수:** 1,000개
- **타임아웃:** 60초
- **페이지 크기:** 최대 1,000행/페이지

---

## 관련 문서

- [📖 Spreadsheet Integration Guide](./SPREADSHEET_INTEGRATION_GUIDE.md)
- [📖 CDN Transform Reference](./CDN_TRANSFORM_REFERENCE.md)
- [🔗 Snapkit 공식 문서](https://snapkit.studio/docs)

---

**마지막 업데이트:** 2025-01-07

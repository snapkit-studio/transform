# CloudFront 타임아웃 설정 가이드

## 📚 목차

1. [개요](#개요)
2. [빠른 시작 (Quick Start)](#빠른-시작-quick-start)
3. [타임아웃 체인 아키텍처](#타임아웃-체인-아키텍처)
4. [각 설정 상세 설명](#각-설정-상세-설명)
   - [Connection attempts](#1-connection-attempts-연결-시도-횟수)
   - [Connection timeout](#2-connection-timeout-오리진-연결-타임아웃)
   - [Response timeout](#3-response-timeout-오리진-응답-타임아웃-)
   - [Keep-alive timeout](#4-keep-alive-timeout-keep-alive-타임아웃)
5. [타임아웃 간 상호작용](#타임아웃-간-상호작용)
6. [최종 권장 설정](#최종-권장-설정)
7. [추가 권장사항](#추가-권장사항)
8. [트러블슈팅](#트러블슈팅)

---

## 개요

Snapkit asset-transform는 실시간 이미지 변환 서비스로, **CloudFront와 오리진 서버(EC2/Fastify) 간의 타임아웃 설정**이 서비스 안정성에 매우 중요합니다.

### 왜 타임아웃 설정이 중요한가?

- **AVIF 변환**: 고품질 압축으로 30초 이상 소요 가능
- **대용량 이미지**: S3 다운로드에 25초까지 소요
- **504 Gateway Timeout 방지**: 각 레이어가 조화롭게 설정되어야 함
- **성능 최적화**: 적절한 Keep-alive 설정으로 연결 재사용

### 이 문서의 목적

CloudFront의 4가지 타임아웃 설정을 Snapkit asset-transform의 내부 타임아웃 체인과 조화롭게 구성하여:

- ✅ 안정적인 서비스 운영
- ✅ 504 Gateway Timeout 에러 방지
- ✅ 최적의 성능 확보
- ✅ Graceful error handling

---

## 빠른 시작 (Quick Start)

### 권장 CloudFront 오리진 설정

```yaml
# CloudFront Distribution → Origins → Edit Origin

Connection attempts: 3
Connection timeout: 10 seconds
Response timeout: 120 seconds
Keep-alive timeout: 120 seconds
```

### AWS Console에서 설정하기

1. **CloudFront Console** 접속
2. Distribution 선택 → **Origins** 탭
3. asset-transform 오리진 선택 → **Edit** 클릭
4. **Connection Settings** 섹션에서 위 값들 입력
5. **Save changes**

### Terraform/CDK 예시

```hcl
# Terraform
resource "aws_cloudfront_origin" "image_proxy" {
  domain_name              = "asset-transform.snapkit.studio"
  origin_id                = "asset-transform-origin"

  custom_origin_config {
    http_port                = 80
    https_port               = 443
    origin_protocol_policy   = "https-only"
    origin_ssl_protocols     = ["TLSv1.2"]

    # 타임아웃 설정
    origin_keepalive_timeout = 120  # Keep-alive timeout
    origin_read_timeout      = 120  # Response timeout
  }

  connection_attempts = 3        # Connection attempts
  connection_timeout  = 10       # Connection timeout
}
```

---

## 타임아웃 체인 아키텍처

### 전체 타임아웃 흐름

```
┌─────────────────────────────────────────────────────────────────┐
│                     CloudFront (사용자 요청)                      │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ Connection attempts: 3회                                         │
│ Connection timeout: 10초  ← TCP 연결 맺기                        │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ Response timeout: 120초   ← HTTP 응답 전체 수신                     │
│                                                                 │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ Fastify Connection Timeout: 120초                      │    │
│  │                                                        │    │
│  │  ┌──────────────────────────────────────────────────┐  │    │
│  │  │ Controller Total: 50초                            │  │    │
│  │  │                                                   │  │    │
│  │  │  ┌────────────────────────────────────────────┐  │  │    │
│  │  │  │ S3 Fetch: 25초                              │  │  │    │
│  │  │  └────────────────────────────────────────────┘  │  │    │
│  │  │          ↓                                        │  │    │
│  │  │  ┌────────────────────────────────────────────┐  │  │    │
│  │  │  │ Sharp Processing: 30초                      │  │  │    │
│  │  │  └────────────────────────────────────────────┘  │  │    │
│  │  └──────────────────────────────────────────────────┘  │    │
│  └────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ Keep-alive timeout: 120초 ← 연결 재사용 (성능 최적화)            │
│ Fastify Keep-alive: 130초                                        │
└─────────────────────────────────────────────────────────────────┘
```

### 타임아웃 계층 구조

| 레이어                 | 타임아웃  | 여유 시간 | 목적                     |
| ---------------------- | --------- | --------- | ------------------------ |
| S3 Fetch               | 25초      | -         | 원본 이미지 다운로드     |
| Sharp Processing       | 30초      | +5초      | AVIF 변환 등 이미지 처리 |
| Controller Total       | 50초      | +20초     | 전체 요청 처리           |
| **Fastify Connection** | **120초** | **+70초** | **HTTP 연결 전체**       |
| CloudFront Response    | 120초     | 동일 ✅   | 오리진 응답 수신         |
| CloudFront Keep-alive  | 120초     | -         | 연결 재사용              |
| Fastify Keep-alive     | 130초     | +10초 ✅  | 연결 유지                |

**핵심 원칙**: 각 상위 레이어는 하위 레이어보다 충분한 여유를 두어 **graceful error handling**을 가능하게 합니다.

---

## 각 설정 상세 설명

### 1. Connection attempts (연결 시도 횟수)

#### 📖 개념

CloudFront가 오리진 서버(EC2/Fastify)에 **연결을 시도하는 최대 횟수**입니다. 연결 실패 시 자동으로 재시도합니다.

#### 🔧 작동 방식

```
[1차 시도]
CloudFront → 오리진 연결 시도
   ↓ (실패 - 네트워크 일시 장애)

[2차 시도] - Connection timeout(10초) 내 재시도
CloudFront → 오리진 연결 시도
   ↓ (실패)

[3차 시도] - Connection timeout(10초) 내 재시도
CloudFront → 오리진 연결 시도
   ↓ (성공 또는 최종 실패)
```

#### 📊 설정값별 영향

| 값         | 장점                                                     | 단점                                           | 총 대기시간 (실패 시) |
| ---------- | -------------------------------------------------------- | ---------------------------------------------- | --------------------- |
| **1회**    | • 빠른 실패<br>• 리소스 절약                             | • 일시적 네트워크 장애에 취약<br>• 복원력 낮음 | 10초                  |
| **3회** ⭐ | • 일시적 장애 복구 가능<br>• AWS 기본값<br>• 검증된 설정 | • 실패 시 대기시간 증가                        | 30초                  |
| **5회+**   | • 안정성 최대화                                          | • 과도한 지연<br>• 리소스 낭비                 | 50초+                 |

#### ✅ 권장값: **3회**

**이유:**

1. **일시적 장애 대응**
   - 네트워크 패킷 손실
   - 순간적인 서버 부하
   - PM2 프로세스 재시작 중

2. **합리적인 대기시간**
   - 실패 시 최대 30초 (10초 × 3회)
   - 사용자 경험과 안정성의 균형

3. **검증된 설정**
   - AWS CloudFront의 기본값
   - 대부분의 프로덕션 환경에서 사용

#### 🎯 Snapkit 적용 시나리오

**시나리오 1: 정상 상태**

```
1차 시도 → 즉시 연결 성공 (100-200ms)
```

**시나리오 2: PM2 재시작 중**

```
1차 시도 → 실패 (서버 재시작 중)
2차 시도 → 실패 (아직 부팅 중)
3차 시도 → 성공 (2-5초 후 서버 준비 완료)
```

**시나리오 3: 인스턴스 다운**

```
1차 시도 → 실패 (10초 타임아웃)
2차 시도 → 실패 (10초 타임아웃)
3차 시도 → 실패 (10초 타임아웃)
총 30초 후 최종 실패 → 사용자에게 에러 반환
```

---

### 2. Connection timeout (오리진 연결 타임아웃)

#### 📖 개념

CloudFront가 오리진 서버에 **TCP 연결을 맺는 데 허용하는 최대 시간**입니다. HTTP 요청 전, TCP handshake 단계의 타임아웃입니다.

#### 🔧 작동 방식 (TCP 3-way Handshake)

```
CloudFront: SYN → [Connection timeout 시작]
   ↓
오리진: SYN-ACK (응답)
   ↓
CloudFront: ACK → [연결 성공, timeout 종료]
   ↓
HTTP 요청 시작 (Response timeout으로 전환)
```

**중요**: 이 타임아웃은 연결을 **맺는** 시간이지, 응답을 **받는** 시간이 아닙니다.

#### 📊 설정값별 영향

| 값          | 적합한 경우                           | 부적합한 경우                      | 일반적인 연결 시간 |
| ----------- | ------------------------------------- | ---------------------------------- | ------------------ |
| **4초**     | • 동일 리전<br>• 안정적 네트워크      | • 크로스 리전<br>• 불안정 네트워크 | 100-500ms          |
| **10초** ⭐ | • 대부분의 경우<br>• 리전 간 연결     | • 극도로 느린 네트워크             | 100-200ms (정상)   |
| **30초**    | • 글로벌 분산<br>• 매우 느린 네트워크 | • 빠른 실패 필요                   | 1-2초 (느림)       |

#### ✅ 권장값: **10초**

**이유:**

1. **정상 상태에서는 1초 이내 연결**
   - CloudFront → EC2: 보통 100-200ms
   - 리전 간에도 500ms 이내

2. **충분한 여유 제공**
   - 네트워크 혼잡 시 재시도 여유
   - 인스턴스 부팅/재시작 시 대기
   - 리전 간 지연 흡수

3. **10초 이상 = 인프라 문제**
   - 인스턴스 다운
   - 방화벽/보안 그룹 문제
   - 네트워크 단절
   - → 빠르게 실패하여 에러 반환

#### 🎯 Snapkit 적용 시나리오

**시나리오 1: 정상 운영**

```
CloudFront → EC2 연결: 100-200ms
→ 즉시 HTTP 요청 시작
```

**시나리오 2: PM2 재시작**

```
1차 연결 시도: 실패 (서버 재시작 중)
2-3초 대기
2차 연결 시도: 성공 (서버 준비 완료)
→ 총 2-5초 내 연결
```

**시나리오 3: 인프라 문제**

```
연결 시도: 10초 동안 응답 없음
→ Connection timeout
→ Connection attempts(3회) 설정에 따라 재시도
→ 총 30초 후 최종 실패
```

---

### 3. Response timeout (오리진 응답 타임아웃) ⭐

#### 📖 개념

오리진에서 **HTTP 응답 전체를 받는 데 허용하는 최대 시간**입니다. 가장 중요한 설정으로, 이미지 변환 시간 전체를 커버합니다.

#### 🔧 작동 방식

```
┌─────────────────────────────────────────────────────────┐
│ CloudFront → HTTP 요청 전송                              │
│    ↓ [Response timeout 시작]                            │
│                                                          │
│ 오리진 → S3에서 이미지 다운로드 (최대 25초)              │
│    ↓                                                     │
│ 오리진 → Sharp로 이미지 변환 (최대 30초)                 │
│    ↓                                                     │
│ 오리진 → 변환된 이미지 스트리밍 시작                     │
│    ↓                                                     │
│ CloudFront → 데이터 수신 중... [타임아웃 연장!]          │
│    ↓                                                     │
│ CloudFront → 응답 완료 [timeout 종료]                    │
└─────────────────────────────────────────────────────────┘
```

#### ⚠️ 중요: 데이터 수신 중 타임아웃 연장

**10초마다 데이터를 받으면 타임아웃이 리셋됩니다**

```
예시: 100MB 파일 스트리밍 (Response timeout: 120초)

0초: 응답 시작 (첫 바이트 수신) → 타임아웃 120초 시작
5초: 데이터 수신 중... → 타임아웃 리셋 (120초)
15초: 데이터 수신 중... → 타임아웃 리셋 (120초)
...
5분 후: 모든 데이터 수신 완료 ✅

→ 스트리밍 중에는 타임아웃이 계속 연장되므로 대용량 파일도 전송 가능
```

**문제가 되는 경우**: 처리 시작 전 대기 시간

```
예시: AVIF 변환에 90초 소요

0초: HTTP 요청 전송
↓ [응답 없음, 서버가 처리 중...]
90초: 첫 바이트 수신 시작
→ Response timeout(120초) 이내이므로 성공 ✅

만약 Response timeout이 60초였다면?
→ 60초에 타임아웃 발생 → 504 Gateway Timeout ❌
```

#### 📊 설정값별 영향 (Snapkit 기준)

| 값           | S3(25초) + Sharp(30초) | 여유 시간 | 결과                                               |
| ------------ | ---------------------- | --------- | -------------------------------------------------- |
| **60초**     | 55초 소요 예상         | +5초      | ❌ **여유 없음, 504 에러 위험**                    |
| **90초**     | 55초 소요 예상         | +35초     | ⚠️ Fastify(120초)보다 짧음, CloudFront가 먼저 끊음 |
| **120초** ⭐ | 55초 소요 예상         | +65초     | ✅ **Fastify(120초)와 동일, 안정적**               |
| **180초**    | 55초 소요 예상         | +125초    | ⚠️ 과도한 여유, 실패 시 사용자 대기 증가           |

#### ✅ 권장값: **120초**

**이유:**

1. **Fastify connectionTimeout(120초)와 동일하게 설정**

   ```
   시나리오: 처리 시간 115초 소요

   115초: Fastify가 처리 완료 → 응답 전송
   116초: CloudFront가 응답 수신 ✅

   CloudFront Response timeout = Fastify Connection timeout
   → 두 시스템이 동일한 기준으로 작동
   → 안정적인 처리 보장
   ```

   ```
   시나리오: 처리 시간 초과 (120초 도달)

   120초: Fastify와 CloudFront 모두 타임아웃
   → Fastify가 연결 종료
   → CloudFront가 504 Gateway Timeout 반환
   → 사용자에게 명확한 타임아웃 신호
   ```

2. **최악의 시나리오 커버**

   ```
   실제 처리 시간 분석:

   S3 다운로드:    25초 (10MB 원본 이미지)
   Sharp 변환:     30초 (AVIF 고품질 압축)
   네트워크 지연:   5초 (리전 간 통신)
   응답 생성:       5초 (메타데이터 처리)
   ────────────────────
   총:             65초

   120초 타임아웃 → 55초 여유 ✅
   ```

3. **현재 코드 설계와 일치**

   `apps/asset-transform/src/main.ts:41-44`:

   ```typescript
   // 120초 타임아웃 설정
   // 이유: CloudFront Response timeout(120초)과 동일하게 설정
   // 대용량 파일 스트리밍 시 안정적인 처리 시간 확보
   connectionTimeout: 120000,
   ```

#### 🎯 Snapkit 적용 시나리오

**시나리오 1: 일반적인 이미지 변환**

```
요청: /image.jpg?w=800&f=webp

S3 다운로드: 2초 (1MB 원본)
Sharp 변환: 3초 (WebP 변환)
응답 전송: 1초
─────────────
총: 6초 → 120초 이내 ✅
```

**시나리오 2: 대용량 AVIF 변환**

```
요청: /banner.png?w=3840&f=avif&q=90

S3 다운로드: 20초 (8MB 원본)
Sharp 변환: 45초 (AVIF 고품질 압축)
응답 전송: 3초
─────────────
총: 68초 → 120초 이내 ✅
```

**시나리오 3: 극한 상황 (타임아웃 발생)**

```
요청: /huge.tiff?w=8000&f=avif

S3 다운로드: 40초 (80MB 원본)
Sharp 변환: 90초 (대용량 AVIF 처리)
─────────────
총: 130초 → Fastify timeout(120초) 발생

120초: Fastify와 CloudFront 모두 타임아웃
→ CloudFront가 504 Gateway Timeout 반환
→ 사용자에게 "처리 시간 초과" 메시지 전달 ✅
```

**시나리오 4: 대용량 파일 스트리밍**

```
요청: /video-thumbnail.mp4?w=1920

S3 다운로드: 40초 (100MB 비디오)
FFmpeg 처리: 30초
응답 스트리밍: 10초 (1MB/초)
─────────────

하지만 데이터를 계속 수신하므로 타임아웃 리셋
→ 총 처리 시간과 무관하게 성공 ✅
```

---

### 4. Keep-alive timeout (Keep-alive 타임아웃)

#### 📖 개념

CloudFront와 오리진 간 **TCP 연결을 유지하는 시간**입니다. 한 번 맺은 연결을 재사용하여 성능을 향상시킵니다.

#### 🔧 작동 방식

```
[요청 1: 새 연결 맺기]
CloudFront → 오리진 연결 (TCP handshake: 100ms)
    ↓
CloudFront → HTTP 요청 1 전송
    ↓
오리진 → 응답 1 반환
    ↓ [연결 유지, Keep-alive timeout 시작: 120초]

[요청 2: 연결 재사용! (30초 후)]
CloudFront → HTTP 요청 2 전송 (연결 재사용! TCP handshake 생략)
    ↓
오리진 → 응답 2 반환
    ↓ [연결 유지, timeout 리셋: 120초]

[요청 3: 연결 재사용! (40초 후)]
CloudFront → HTTP 요청 3 전송
    ↓
오리진 → 응답 3 반환
    ↓ [연결 유지, timeout 리셋: 120초]

[120초간 요청 없음]
    ↓
연결 자동 종료

[새 요청 발생]
CloudFront → 새 연결 맺기 (다시 TCP handshake)
```

#### 🚀 성능 이점

| 시나리오          | 새 연결 (Keep-alive 없음) | 연결 재사용 (Keep-alive) | 절약 시간     |
| ----------------- | ------------------------- | ------------------------ | ------------- |
| TCP handshake     | 100ms                     | 0ms                      | **-100ms**    |
| SSL/TLS handshake | 200ms                     | 0ms                      | **-200ms**    |
| **총 오버헤드**   | **300ms**                 | **0ms**                  | **-300ms** ✅ |

**실제 효과 (예시):**

```
시나리오: 사용자가 갤러리 페이지 진입 (20개 이미지)

Keep-alive 없이:
각 이미지마다 새 연결 → 20 × 300ms = 6초 오버헤드
총 로딩 시간: 이미지 처리(10초) + 연결(6초) = 16초 ❌

Keep-alive 사용:
첫 이미지만 새 연결(300ms), 나머지는 재사용(0ms)
총 로딩 시간: 이미지 처리(10초) + 연결(0.3초) = 10.3초 ✅

→ 5.7초 (35%) 성능 향상!
```

#### 📊 설정값별 영향

| 값           | 장점                               | 단점                                     | 적합한 경우            |
| ------------ | ---------------------------------- | ---------------------------------------- | ---------------------- |
| **5초**      | • 리소스 절약<br>• 빠른 연결 정리  | • 연결 재사용 거의 불가능<br>• 성능 저하 | 매우 낮은 트래픽       |
| **60초**     | • 균형잡힌 설정<br>• 적당한 재사용 | • 트래픽 버스트 시 비효율                | 일반적인 웹 서비스     |
| **120초** ⭐ | • 높은 재사용률<br>• 최적의 성능   | • 약간의 리소스 사용                     | **이미지 서비스 최적** |
| **300초+**   | • 최대 재사용                      | • 과도한 리소스 점유<br>• 좀비 연결 위험 | 매우 높은 트래픽       |

#### ✅ 권장값: **120초**

**이유:**

1. **Fastify keepAliveTimeout(130초)보다 10초 짧게 설정**

   ```
   왜 CloudFront를 더 짧게 설정해야 하나?

   시나리오: CloudFront(120초) vs Fastify(130초)

   [120초 시점]
   CloudFront: "120초 지났으니 연결 종료"
   Fastify: "아직 130초 안 됐으니 연결 유지 중"

   [121초: CloudFront 연결 종료 완료]
   CloudFront → 연결 종료
   Fastify → 연결 종료 인지 (10초 여유)

   [130초 시점]
   Fastify → 연결 정리 완료 ✅

   Fastify가 CloudFront보다 길게 설정되면?
   → CloudFront가 먼저 연결 종료
   → Fastify가 안전하게 연결 정리
   → 리소스 누수 방지 ✅
   ```

   **핵심**: 서버(Fastify)의 Keep-alive는 클라이언트(CloudFront)보다 길어야 안전하게 연결을 정리할 수 있습니다.

2. **이미지 서비스 패턴에 최적**

   ```
   사용자 행동 패턴 분석:

   패턴 1: 갤러리 페이지 진입
   ┌──────────────────────────────────────────┐
   │ 0초: 페이지 로드 → 20개 이미지 요청      │
   │ 5초: 모든 이미지 로딩 완료               │
   │ → 모두 동일 연결 재사용 ✅                │
   └──────────────────────────────────────────┘

   패턴 2: 스크롤 브라우징
   ┌──────────────────────────────────────────┐
   │ 0초: 첫 10개 이미지 로드                 │
   │ 30초: 스크롤 → 다음 10개 이미지          │
   │ 60초: 스크롤 → 다음 10개 이미지          │
   │ → 모두 동일 연결 재사용 ✅                │
   └──────────────────────────────────────────┘

   패턴 3: 이미지 편집
   ┌──────────────────────────────────────────┐
   │ 0초: 원본 이미지 로드                    │
   │ 20초: 크롭 적용 → 미리보기 요청          │
   │ 45초: 리사이즈 → 미리보기 요청           │
   │ 80초: 필터 적용 → 미리보기 요청          │
   │ → 모두 동일 연결 재사용 ✅                │
   └──────────────────────────────────────────┘

   120초면 대부분의 사용자 세션에서 연결 재사용 가능
   ```

3. **리소스 효율성**

   ```
   연결 수 계산:

   Keep-alive 없이 (매 요청 새 연결):
   100 req/sec × 0.3초(연결 시간) = 30개 동시 연결

   Keep-alive 120초:
   100 req/sec × 0.05초(처리 시간) = 5개 동시 연결
   → 85% 연결 수 감소 ✅

   EC2 인스턴스 리소스:
   - TCP 소켓 점유 감소
   - CPU (SSL handshake) 감소
   - 메모리 사용 감소
   ```

#### 🎯 Snapkit 적용 시나리오

**시나리오 1: 대시보드 페이지 로딩**

```
사용자: 대시보드 진입

0초: CloudFront → 오리진 연결 (TCP + SSL: 300ms)
0.3초: 첫 이미지 요청
0.5초: 2번째 이미지 요청 (연결 재사용! 0ms 오버헤드)
0.8초: 3번째 이미지 요청 (연결 재사용!)
...
5초: 20번째 이미지 요청 (연결 재사용!)

→ 총 연결 오버헤드: 300ms (1회만)
→ Keep-alive 없었다면: 6초 (20회)
→ 5.7초 절약! ✅
```

**시나리오 2: 이미지 에디터**

```
사용자: 이미지 편집 중

0초: 원본 이미지 로드
20초: 크롭 미리보기 (연결 재사용)
45초: 필터 미리보기 (연결 재사용)
80초: 최종 다운로드 (연결 재사용)

→ 120초 Keep-alive로 모든 요청이 동일 연결 사용 ✅
```

**시나리오 3: 연결 종료 및 재생성**

```
0초: 사용자 A → 이미지 요청 (새 연결)
30초: 사용자 A → 다른 이미지 (연결 재사용)
120초: Keep-alive timeout → 연결 자동 종료
150초: 사용자 A → 새 이미지 요청 (새 연결 생성)

→ 적절한 시점에 리소스 정리 ✅
```

**시나리오 4: Fastify와의 조화**

```
[CloudFront Keep-alive: 120초, Fastify Keep-alive: 130초]

0초: 연결 생성
50초: 요청 처리
120초: CloudFront가 연결 종료 신호 전송 (FIN)
121초: Fastify가 FIN 수신 → 연결 종료 인지
130초: Fastify가 연결 정리 완료

새 요청:
CloudFront → 새 연결 생성
Fastify → 새 연결 수락 ✅

만약 Fastify가 100초였다면?
100초: Fastify가 먼저 연결 종료
120초: CloudFront가 연결 종료 시도 → 이미 끊김
→ 불필요한 재시도 발생 ❌
```

---

## 타임아웃 간 상호작용

### 전체 플로우 (성공 케이스)

```
┌───────────────────────────────────────────────────────────────┐
│ 1. 연결 단계 (Connection timeout: 10초)                       │
├───────────────────────────────────────────────────────────────┤
│                                                                │
│ CloudFront → 오리진 TCP 연결                                   │
│    ↓ (100-200ms)                                              │
│ 연결 성공! ✅                                                   │
│                                                                │
└───────────────────────────────────────────────────────────────┘
                            ↓
┌───────────────────────────────────────────────────────────────┐
│ 2. 요청/응답 단계 (Response timeout: 120초)                   │
├───────────────────────────────────────────────────────────────┤
│                                                                │
│ CloudFront → HTTP 요청 전송                                    │
│    ↓                                                           │
│ 오리진 → S3 다운로드 (25초)                                    │
│    ↓                                                           │
│ 오리진 → Sharp 변환 (30초)                                     │
│    ↓                                                           │
│ 오리진 → 응답 스트리밍 시작                                    │
│    ↓                                                           │
│ CloudFront → 응답 수신 완료 (총 65초) ✅                        │
│                                                                │
└───────────────────────────────────────────────────────────────┘
                            ↓
┌───────────────────────────────────────────────────────────────┐
│ 3. 연결 유지 단계 (Keep-alive: 120초)                         │
├───────────────────────────────────────────────────────────────┤
│                                                                │
│ CloudFront: "연결 유지, 120초 대기"                            │
│ Fastify: "연결 유지, 110초 대기"                               │
│    ↓                                                           │
│ [30초 후 새 요청]                                              │
│ CloudFront → HTTP 요청 2 (연결 재사용!) ✅                      │
│    ↓                                                           │
│ 응답 처리...                                                   │
│                                                                │
└───────────────────────────────────────────────────────────────┘
```

### 실패 시나리오별 동작

#### 시나리오 A: 오리진 서버 다운

```
CloudFront → 연결 시도 1
    ↓ (Connection timeout: 10초)
❌ 연결 실패

CloudFront → 연결 시도 2 (Connection attempts: 3)
    ↓ (10초)
❌ 연결 실패

CloudFront → 연결 시도 3
    ↓ (10초)
❌ 연결 실패

→ 총 30초 후 최종 실패
→ 사용자에게 "502 Bad Gateway" 반환
```

#### 시나리오 B: 처리 시간 초과 (Response timeout)

```
CloudFront → 연결 성공 (0.2초)
    ↓
CloudFront → HTTP 요청 전송
    ↓
오리진 → 처리 시작...
    ↓ (50초)
오리진 → 아직 처리 중...
    ↓ (100초)
오리진 → 아직 처리 중...
    ↓ (120초)
❌ CloudFront Response timeout!

→ 사용자에게 "504 Gateway Timeout" 반환
→ 오리진은 계속 처리 중 (백그라운드)
→ Sentry에 타임아웃 에러 로깅
```

#### 시나리오 C: Fastify 타임아웃 (정상 처리)

```
CloudFront → 연결 성공
    ↓
오리진 → 처리 시작...
    ↓ (50초)
오리진 → 아직 처리 중...
    ↓ (120초)
❌ Fastify connectionTimeout!
    ↓
오리진 → 연결 종료
CloudFront → 504 Gateway Timeout
    ↓
→ 사용자에게 타임아웃 메시지 전달
→ Sentry에 처리 시간 초과 로깅
```

**CloudFront와 Fastify가 동일한 타임아웃 설정의 장점:**

```
✅ 올바른 설정: CloudFront(120초) = Fastify(120초)
→ 두 시스템이 동일한 기준으로 작동
→ 명확한 타임아웃 기준 설정
→ 안정적이고 예측 가능한 동작
→ 대용량 파일 스트리밍 시간 충분히 확보
```

#### 시나리오 D: Keep-alive 연결 종료

```
[정상적인 종료]

0초: 연결 생성 → 요청 처리
    ↓
120초: CloudFront Keep-alive timeout
    ↓
CloudFront → FIN 패킷 전송 (연결 종료 신호)
    ↓
Fastify → FIN 수신 ✅
    ↓
130초: Fastify Keep-alive timeout
    ↓
Fastify: "연결 정리 완료"

[새 요청 발생]
CloudFront → 새 TCP 연결 생성
    ↓
정상 처리 ✅
```

---

## 최종 권장 설정

### CloudFront Origin 설정

```yaml
# CloudFront Distribution → Origins → Edit Origin
# Origin: asset-transform.snapkit.studio

Connection Settings:
  Connection attempts: 3 # 일시적 장애 복구
  Connection timeout: 10 seconds # 빠른 연결 또는 빠른 실패
  Response timeout: 120 seconds # Fastify(90초) + 30초 여유
  Keep-alive timeout: 120 seconds # Fastify(110초) + 10초 여유
```

### 설정의 핵심 원칙

#### 1. ⚡ 빠른 연결 (Fast Connection)

```
Connection timeout: 10초
→ 정상: 0.2초 내 연결
→ 문제: 10초 × 3회 = 30초 내 실패 판단
```

#### 2. ⏰ 충분한 처리 시간 (Adequate Processing Time)

```
Response timeout: 120초
→ 일반 이미지: 5-15초
→ 대용량 AVIF: 40-70초
→ 극한 상황: 90초 (Fastify timeout)
→ CloudFront는 120초까지 대기
```

#### 3. 🔄 효율적 재사용 (Efficient Reuse)

```
Keep-alive timeout: 120초
→ 갤러리 페이지: 연결 1회 생성으로 20개 이미지 로드
→ 이미지 편집: 80초간 여러 미리보기 요청을 동일 연결 사용
→ 120초 후 자동 정리
```

#### 4. 🛡️ Graceful Degradation

```
각 레이어가 순차적으로 타임아웃:

S3(25초) < Sharp(30초) < Controller(50초) <
Fastify(120초) = CloudFront(120초)

Keep-alive: CloudFront(120초) < Fastify(130초)

→ 처리 레이어에서 순차적 타임아웃
→ Connection timeout은 동일하게 설정하여 안정성 확보
→ Keep-alive는 서버가 클라이언트보다 길게 설정
```

### 타임아웃 체인 검증

```typescript
// apps/asset-transform/src/config/timeout.config.ts

export const TIMEOUT_CONFIG = {
  S3_FETCH: 25000,            // 25초
  SHARP_PROCESSING: 30000,    // 30초
  CONTROLLER_TOTAL: 50000,    // 50초
  FASTIFY_CONNECTION: 120000, // 120초 ← CloudFront Response(120초)와 동일
} as const;

// apps/asset-transform/src/main.ts
connectionTimeout: 120000,    // 120초
keepAliveTimeout: 130000,     // 130초

// CloudFront 설정 (AWS Console)
CloudFront Response timeout: 120초  ✅
CloudFront Keep-alive: 120초         ✅

// 검증: 각 단계가 올바른 순서인지 확인
25 < 30 < 50 < 120 = 120  ✅
Keep-alive: 120 < 130  ✅
```

---

## 추가 권장사항

### 1. Origin Shield 활성화 고려

**Origin Shield란?**

- CloudFront와 오리진 사이의 추가 캐싱 레이어
- 원본 서버 부하 감소
- 캐시 히트율 향상

**설정 방법:**

```
CloudFront Console → Origins → Edit
→ Enable Origin Shield: Yes
→ Origin Shield region: ap-northeast-2 (서울)
```

**비용 vs 효과:**

```
비용: $0.01 per 10,000 requests
효과:
- 오리진 요청 50-80% 감소
- 응답 속도 20-30% 향상
- 오리진 서버 부하 대폭 감소
```

### 2. CloudFront Cache 정책

#### 기본 Cache 정책

```yaml
Cache Policy:
  # 쿼리 파라미터 기반 캐싱 (필수!)
  Query strings: All

  # 헤더는 캐싱하지 않음
  Headers: None

  # 쿠키는 필요 없음
  Cookies: None

  # TTL 설정
  Minimum TTL: 0 seconds # 동적 응답 허용
  Maximum TTL: 31536000 seconds # 1년
  Default TTL: 86400 seconds # 1일
```

#### Cache Key 최적화

```
❌ 잘못된 예: 모든 헤더 포함
→ Cache Key: url + query + all headers
→ 캐시 히트율 낮음 (User-Agent 등으로 키가 달라짐)

✅ 올바른 예: 쿼리 파라미터만 포함
→ Cache Key: url + query
→ 캐시 히트율 높음
```

#### 변환된 이미지 적극 캐싱

```
예시: /image.jpg?w=800&f=webp

첫 요청: Origin fetch (2초) → CloudFront 캐시 저장
이후 요청: CloudFront 캐시 히트 (0.05초) ✅

→ 40배 빠른 응답!
```

### 3. 모니터링 설정

#### CloudWatch Metrics

**필수 메트릭:**

```yaml
Metrics to Monitor:
  - OriginLatency: 오리진 응답 시간
    Alert: > 5000ms (평균)

  - 5xxErrorRate: 서버 에러율
    Alert: > 1%

  - OriginTimeouts: 타임아웃 발생 횟수
    Alert: > 10 per hour

  - CacheHitRate: 캐시 히트율
    Alert: < 70%
```

**CloudWatch Alarm 설정:**

```bash
# 504 Gateway Timeout 알람
aws cloudwatch put-metric-alarm \
  --alarm-name "asset-transform-504-errors" \
  --metric-name 5xxErrorRate \
  --namespace AWS/CloudFront \
  --statistic Average \
  --period 300 \
  --threshold 1 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1
```

#### 로그 분석

**CloudFront Access Logs 활성화:**

```
Distribution Settings → Logs
→ Enable logging: Yes
→ S3 bucket: snapkit-cloudfront-logs
→ Log prefix: asset-transform/
```

**분석할 항목:**

```sql
-- Athena 쿼리 예시

-- 타임아웃 발생 패턴 분석
SELECT
  date_format(from_unixtime("time"), '%Y-%m-%d %H:00') as hour,
  COUNT(*) as timeout_count
FROM cloudfront_logs
WHERE sc_status = 504
GROUP BY 1
ORDER BY 1 DESC

-- 평균 오리진 응답 시간
SELECT
  AVG(time_taken) as avg_response_time,
  APPROX_PERCENTILE(time_taken, 0.95) as p95_response_time
FROM cloudfront_logs
WHERE sc_status = 200
```

### 4. Graceful Degradation 전략

#### 타임아웃 발생 시 대응

**Option 1: 원본 이미지 제공**

```typescript
// image.controller.ts
try {
  const transformed = await this.imageService.transform(params);
  return transformed;
} catch (error) {
  if (error instanceof TimeoutError) {
    // 변환 실패 시 원본 이미지 제공
    return this.imageService.getOriginal(params.path);
  }
  throw error;
}
```

**Option 2: 에러 이미지 반환**

```typescript
catch (error) {
  if (error instanceof TimeoutError) {
    // 처리 시간 초과 메시지 이미지 반환
    return this.imageService.getTimeoutPlaceholder();
  }
}
```

**Option 3: 비동기 처리 큐**

```typescript
catch (error) {
  if (error instanceof TimeoutError) {
    // 백그라운드 큐에 추가
    await this.queueService.addTransformJob(params);

    // 일단 원본 반환
    return this.imageService.getOriginal(params.path);
  }
}
```

---

## 트러블슈팅

### 504 Gateway Timeout 발생 시

#### 1. 원인 파악

**CloudWatch Logs 확인:**

```bash
# 최근 타임아웃 로그 확인
aws logs filter-log-events \
  --log-group-name /aws/lambda/asset-transform \
  --filter-pattern "504" \
  --start-time $(date -u -d '1 hour ago' +%s)000
```

**Sentry 에러 확인:**

- 타임아웃 발생 URL 패턴 확인
- 원본 이미지 크기 확인
- 변환 파라미터 확인

#### 2. 일반적인 원인과 해결책

| 원인                                 | 증상                                       | 해결책                                                              |
| ------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------- |
| **CloudFront Response timeout 부족** | 변환 시간 > 120초                          | • 원본 이미지 크기 제한<br>• AVIF 품질 제한<br>• 타임아웃 증가 고려 |
| **타임아웃 동시 발생**               | CloudFront와 Fastify 모두 120초에 타임아웃 | • 정상 동작 (설계된 동작)<br>• 처리 시간 단축 필요 시 최적화 검토   |
| **S3 다운로드 느림**                 | 대용량 원본 이미지                         | • S3 Transfer Acceleration 활성화<br>• 원본 크기 제한 (50MB 이하)   |
| **Sharp 처리 느림**                  | AVIF 변환 시간 초과                        | • 품질 제한 (q=85 이하)<br>• 크기 제한 적용                         |

#### 3. 긴급 대응

```bash
# 1. CloudFront Response timeout 임시 증가
aws cloudfront update-distribution \
  --id E123ABC \
  --distribution-config file://distribution-config.json
# Response timeout을 180초로 증가

# 2. Fastify connectionTimeout 증가
# apps/asset-transform/src/main.ts
connectionTimeout: 150000,  # 150초로 임시 증가
keepAliveTimeout: 160000,   # 160초로 Keep-alive도 함께 증가

# 3. 배포
pm2 restart asset-transform
```

### Connection Timeout 발생 시

#### 원인 파악

```bash
# EC2 인스턴스 상태 확인
aws ec2 describe-instances --instance-ids i-123abc

# 보안 그룹 확인
aws ec2 describe-security-groups --group-ids sg-123abc

# 네트워크 ACL 확인
aws ec2 describe-network-acls
```

#### 일반적인 원인

| 원인                  | 확인 방법                    | 해결책                                                 |
| --------------------- | ---------------------------- | ------------------------------------------------------ |
| **인스턴스 다운**     | `aws ec2 describe-instances` | • 인스턴스 재시작<br>• Auto Scaling 확인               |
| **보안 그룹 문제**    | 포트 443 허용 여부           | • 보안 그룹 인바운드 규칙 확인<br>• CloudFront IP 허용 |
| **방화벽 차단**       | `telnet ip 443`              | • 방화벽 규칙 확인<br>• VPC 설정 확인                  |
| **PM2 프로세스 다운** | `pm2 list`                   | • `pm2 restart asset-transform`                        |

### Keep-alive 연결 문제

#### 증상: 연결이 자주 끊김

**CloudWatch 로그 확인:**

```sql
-- 연결 재사용률 분석
SELECT
  COUNT(*) as total_requests,
  SUM(CASE WHEN time_to_first_byte < 0.1 THEN 1 ELSE 0 END) as kept_alive_requests,
  SUM(CASE WHEN time_to_first_byte < 0.1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as reuse_rate
FROM cloudfront_logs
WHERE date = current_date
```

**해결책:**

```yaml
# CloudFront Keep-alive가 Fastify보다 긴 경우
문제: CloudFront(150초) > Fastify(130초)
해결: CloudFront를 120초로 감소 (Fastify보다 짧게)

# Fastify가 연결을 조기 종료하는 경우
문제: 설정은 130초인데 실제로는 60초에 종료
확인: Fastify 로그에서 연결 종료 로그 확인
해결: Load Balancer 타임아웃 확인 (ALB는 60초 기본값)
```

#### 증상: 리소스 사용량 증가

**원인: Keep-alive가 너무 길어서 좀비 연결 발생**

```bash
# 현재 TCP 연결 수 확인
netstat -an | grep ESTABLISHED | grep :443 | wc -l

# 연결 상태 분석
ss -s
```

**해결:**

```
Keep-alive를 줄이기보다는 Connection Limits 설정:

# nginx (리버스 프록시 사용 시)
worker_connections 1024;
keepalive_requests 100;

# Fastify (현재 설정 확인)
maxRequestsPerSocket: 100  # 소켓당 최대 요청 수 제한
connectionTimeout: 120000   # 120초
keepAliveTimeout: 130000    # 130초
```

---

## 참고 문서

- [AWS CloudFront Developer Guide - Origin Response Timeout](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/distribution-web-values-specify.html#origin-response-timeout)
- [AWS CloudFront Best Practices](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/best-practices.html)
- [Fastify Documentation - Server](https://www.fastify.io/docs/latest/Reference/Server/)
- [Sharp Documentation - Timeout](https://sharp.pixelplumbing.com/api-utility#timeout)

---

## 변경 이력

| 날짜       | 버전  | 변경 내용                                                                                                                                                                                                                                                                                     |
| ---------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2025-11-22 | 1.0.0 | 초기 문서 작성                                                                                                                                                                                                                                                                                |
| 2025-11-22 | 1.1.0 | 실제 코드 설정에 맞춰 타임아웃 값 업데이트<br>• Fastify connectionTimeout: 90초 → 120초<br>• Fastify keepAliveTimeout: 110초 → 130초<br>• CloudFront Response timeout: 120초 (변경 없음)<br>• CloudFront Keep-alive timeout: 120초 (변경 없음)<br>• 타임아웃 간 상호작용 및 시나리오 업데이트 |

---

**작성일**: 2025-11-22
**작성자**: Snapkit DevOps Team
**문의**: support@snapkit.studio

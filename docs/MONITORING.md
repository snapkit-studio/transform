# Image-Proxy 모니터링 가이드

## 📋 개요

Image-Proxy는 다음 도구들을 통해 서비스를 모니터링합니다:

- **Sentry**: 에러 추적, 성능 모니터링 (APM), Profiling
- **헬스체크**: Database, Redis, Memory, Disk 상태 확인
- **구조화된 로깅**: JSON 형식의 로그 + Sentry Breadcrumbs
- **PM2**: 실시간 로그 확인

### 모니터링 아키텍처

```
┌─────────────────────┐
│   Image-Proxy       │
│                     │
│  ┌──────────────┐  │
│  │ LoggerService│  │──┐
│  └──────────────┘  │  │
│         │           │  │
│         ├─ console  │  │
│         └─ Sentry   │  │
│           Breadcrumbs│  │
└─────────────────────┘  │
          │               │
          ├── Sentry ─────┘
          │   (Errors, Performance, Profiling)
          │
          └── PM2 Logs
              (실시간 로그 확인)
```

---

## 🔍 Sentry 모니터링

### 자동 HTTP Transaction 추적

Sentry는 모든 HTTP 요청을 자동으로 추적합니다:

- **트랜잭션 이름**: HTTP 메서드 + 라우트 경로 (예: `GET /api/image/transform`)
- **성능 데이터**: 요청 처리 시간, 상태 코드
- **자동 계측**: NestJS 컨트롤러, 서비스, 미들웨어

### Breadcrumbs (컨텍스트 로그)

LoggerService의 모든 로그는 Sentry Breadcrumbs로 자동 기록됩니다:

```typescript
// LoggerService 사용 시
this.logger.log('이미지 변환 완료', {
  context: 'ImageService.transformImage',
  performance: { duration: '465ms' },
  size: { input: '2.4MB', output: '186KB' },
});

// Sentry에서 확인 가능:
// - 에러 발생 시 이전 로그 흐름 확인
// - 성능 이슈 진단 시 컨텍스트 확인
```

**Breadcrumbs 카테고리**:

- `app`: 일반 애플리케이션 로그
- `ImageService.transformImage`: 이미지 변환 관련
- `S3Service.getObject`: S3 다운로드 관련
- `CloudfrontService.fetchImage`: CloudFront 다운로드 관련

### 에러 추적

모든 에러는 Sentry로 자동 전송됩니다:

```typescript
// LoggerService.logError 사용 시
this.logger.logError('ImageService.transformImage', '이미지 변환 실패', error, {
  url,
  duration: '1200ms',
});

// Sentry에 기록되는 정보:
// - Error stack trace
// - Context metadata
// - Breadcrumbs (이전 로그 흐름)
// - Tags: context별 그룹화
```

### 성능 모니터링 (APM)

Sentry APM을 통해 성능 데이터를 확인할 수 있습니다:

**자동 추적 항목**:

- HTTP 요청 처리 시간
- Database 쿼리 시간
- 외부 API 호출 시간

**확인 가능한 지표**:

- P75, P95, P99 응답 시간
- Throughput (처리량)
- Error Rate (에러율)

### Profiling

Node.js 함수 실행 성능을 실시간으로 프로파일링합니다:

- CPU 사용 패턴 분석
- 느린 함수 식별
- 메모리 사용 추적

### Sentry 대시보드 활용

**Issues (에러 추적)**:

- 에러 발생 빈도 및 영향받은 사용자 수
- Stack trace와 Breadcrumbs
- 에러 그룹화 및 우선순위

**Performance (성능 모니터링)**:

- 트랜잭션별 응답 시간
- Slow endpoints 식별
- 성능 저하 트렌드 분석

**Profiling (프로파일링)**:

- 함수별 CPU 사용률
- 느린 함수 호출 추적
- 최적화 대상 식별

### Slack 알림 설정

Sentry는 Slack과 통합되어 있어 중요 이벤트를 실시간 알림합니다:

- **에러 발생**: 새로운 에러 또는 재발 에러
- **성능 저하**: 응답 시간 임계값 초과
- **알림 조건**: Sentry 프로젝트 설정에서 관리

---

## 🏥 헬스체크 (Health Check)

### 엔드포인트

```
GET /health
```

### 체크 항목

| 항목          | 설명                     | 임계값       |
| ------------- | ------------------------ | ------------ |
| `database`    | PostgreSQL 연결 상태     | Ping 응답    |
| `redis`       | Redis 연결 및 읽기/쓰기  | SET/GET 성공 |
| `memory_heap` | Node.js 힙 메모리 사용량 | 1.5GB        |
| `disk`        | 디스크 사용률            | 90%          |

### 응답 예시

**정상 상태 (200 OK):**

```json
{
  "status": "ok",
  "info": {
    "database": {
      "status": "up"
    },
    "redis": {
      "status": "up",
      "responseTime": "8ms"
    },
    "memory_heap": {
      "status": "up"
    },
    "disk": {
      "status": "up"
    }
  },
  "details": {}
}
```

**에러 상태 (503 Service Unavailable):**

```json
{
  "status": "error",
  "info": {
    "database": {
      "status": "down",
      "message": "Connection timeout"
    }
  },
  "error": {
    "database": {
      "status": "down",
      "message": "Connection timeout"
    }
  },
  "details": {}
}
```

### 헬스체크 활용

**자동 모니터링**:

- AWS Application Load Balancer의 Target Health Check
- Kubernetes Liveness/Readiness Probe
- 서버 모니터링 도구 (Uptime Robot, Pingdom 등)

**수동 확인**:

```bash
# 로컬에서 확인
curl http://localhost:3000/health

# 프로덕션에서 확인
curl https://asset-transform.snapkit.studio/health
```

---

## 📊 구조화된 로깅

### 로그 형식

모든 로그는 JSON 형식으로 출력됩니다:

```json
{
  "timestamp": "2025-01-21T10:30:45.123Z",
  "level": "info",
  "message": "이미지 변환 완료",
  "metadata": {
    "context": "ImageService.transformImage",
    "transform": {
      "width": 800,
      "height": 600,
      "format": "webp",
      "dpr": 2.0
    },
    "performance": {
      "duration": "465ms"
    },
    "size": {
      "input": "2.4MB",
      "output": "186KB",
      "compression": "92%"
    }
  }
}
```

### 로그 레벨

| 레벨      | 설명             | 예시                               |
| --------- | ---------------- | ---------------------------------- |
| `error`   | 에러 및 예외     | 이미지 변환 실패, S3 다운로드 실패 |
| `warn`    | 경고 및 주의사항 | Sharp 인스턴스 정리 실패           |
| `info`    | 일반 정보        | 이미지 변환 완료, 서비스 시작      |
| `debug`   | 디버그 정보      | (현재 미사용)                      |
| `verbose` | 상세 로그        | (현재 미사용)                      |

### 주요 로그 이벤트

**1. 이미지 변환**

```json
{
  "level": "info",
  "message": "이미지 변환 완료",
  "metadata": {
    "context": "ImageService.transformImage",
    "transform": { ... },
    "performance": { "duration": "465ms" },
    "size": { "input": "2.4MB", "output": "186KB" }
  }
}
```

**2. S3 다운로드**

```json
{
  "level": "info",
  "message": "S3 객체 다운로드 완료",
  "metadata": {
    "context": "S3Service.getObject",
    "key": "org123/image.jpg",
    "size": "2.4MB",
    "duration": "120ms"
  }
}
```

**3. CloudFront 다운로드**

```json
{
  "level": "info",
  "message": "CloudFront 이미지 다운로드 완료",
  "metadata": {
    "context": "CloudfrontService.fetchImage",
    "url": "https://cdn.snapkit.studio/...",
    "size": "2.4MB",
    "duration": "85ms"
  }
}
```

**4. 에러 로그**

```json
{
  "level": "error",
  "message": "이미지 변환 실패",
  "metadata": {
    "context": "ImageService.transformImage",
    "error": {
      "message": "Sharp processing failed",
      "stack": "Error: Sharp processing failed\n    at ..."
    },
    "duration": "1200ms"
  }
}
```

---

## 📈 성능 메트릭

### 측정 항목

로그에서 추출 가능한 주요 메트릭:

| 메트릭                   | 필드                   | 설명                     |
| ------------------------ | ---------------------- | ------------------------ |
| 변환 시간                | `performance.duration` | 이미지 변환 총 소요 시간 |
| S3 다운로드 시간         | `duration`             | S3 객체 다운로드 시간    |
| CloudFront 다운로드 시간 | `duration`             | CDN 이미지 다운로드 시간 |
| 압축률                   | `size.compression`     | 변환 후 압축률 (%)       |
| 입력 크기                | `size.input`           | 원본 이미지 크기         |
| 출력 크기                | `size.output`          | 변환된 이미지 크기       |

### 성능 목표

| 항목                        | 목표     | 임계값 |
| --------------------------- | -------- | ------ |
| 이미지 변환 (JPEG/PNG/WebP) | < 500ms  | 1000ms |
| 이미지 변환 (AVIF)          | < 2000ms | 5000ms |
| S3 다운로드                 | < 200ms  | 500ms  |
| CloudFront 다운로드         | < 100ms  | 300ms  |

---

## 🔧 CloudWatch Logs 통합 (선택사항)

### 1. CloudWatch Agent 설치

```bash
# EC2 인스턴스에서 실행
wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i amazon-cloudwatch-agent.deb
```

### 2. Agent 설정

`/opt/aws/amazon-cloudwatch-agent/etc/config.json`:

```json
{
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/asset-transform/app.log",
            "log_group_name": "/aws/ec2/asset-transform",
            "log_stream_name": "{instance_id}",
            "timezone": "UTC"
          }
        ]
      }
    }
  }
}
```

### 3. 로그 수집 설정

**PM2 설정 (ecosystem.config.js):**

```javascript
module.exports = {
  apps: [
    {
      name: 'asset-transform',
      script: './dist/main.js',
      error_file: '/var/log/asset-transform/error.log',
      out_file: '/var/log/asset-transform/app.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      env: {
        NODE_ENV: 'production',
        ENVIRONMENT: 'production',
      },
    },
  ],
};
```

### 4. Agent 시작

```bash
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config \
  -m ec2 \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/config.json \
  -s
```

---

## 🚨 알람 설정

### Sentry 알림 (현재 사용 중)

Sentry를 통해 Slack으로 실시간 알림이 전송됩니다:

**알림 이벤트**:

- 새로운 에러 발생
- 재발한 에러 (Regression)
- 성능 저하 (Slow Transaction)
- 높은 에러율 (Error Rate Spike)

**알림 설정**:

- **프로젝트**: asset-transform
- **알림 채널**: Slack #alerts (기존 설정)
- **알림 빈도**: 스마트 알림 (중복 방지)

**Sentry 대시보드**:

```
https://sentry.io/organizations/snapkit/projects/asset-transform/
```

### 알림 커스터마이징

Sentry 프로젝트 설정에서 다음을 조정할 수 있습니다:

1. **Alert Rules**: 알림 조건 및 임계값 설정
2. **Integrations**: Slack 외 추가 통합 (Email, PagerDuty 등)
3. **Notification Settings**: 개인별 알림 설정

---

## 📖 로그 조회 및 분석

### 로컬 개발 환경

```bash
# 애플리케이션 실행
pnpm dev

# JSON 로그를 읽기 쉬운 형식으로 변환
pnpm dev | jq '.'

# 특정 context만 필터링
pnpm dev | jq 'select(.metadata.context == "ImageService.transformImage")'
```

### 프로덕션 환경 (PM2)

**실시간 로그 확인**:

```bash
# EC2에 SSH 접속
ssh ec2-user@your-instance-ip

# 실시간 로그 확인
pm2 logs asset-transform

# 실시간 로그 (JSON 형식)
pm2 logs asset-transform --json

# 에러 로그만 확인
pm2 logs asset-transform --err

# 마지막 100줄 확인
pm2 logs asset-transform --lines 100
```

**로그 파일 직접 확인**:

```bash
# PM2 로그 파일 위치
tail -f ~/.pm2/logs/asset-transform-out.log
tail -f ~/.pm2/logs/asset-transform-error.log

# JSON 파싱하여 확인
tail -f ~/.pm2/logs/asset-transform-out.log | jq '.'

# 특정 context만 필터링
tail -f ~/.pm2/logs/asset-transform-out.log | jq 'select(.metadata.context == "ImageService.transformImage")'
```

**로그 검색 및 분석**:

```bash
# 에러 로그 검색
grep '"level":"error"' ~/.pm2/logs/asset-transform-out.log

# 특정 시간대 로그 검색
grep '2025-01-21T10:' ~/.pm2/logs/asset-transform-out.log

# 변환 시간이 1초 이상인 로그 찾기
grep '"duration":"[1-9][0-9][0-9][0-9]ms"' ~/.pm2/logs/asset-transform-out.log
```

### CloudWatch Logs Insights 쿼리

**1. 에러율 확인:**

```sql
fields @timestamp, level, message, metadata.context
| filter level = "error"
| stats count() by bin(5m)
```

**2. 평균 변환 시간:**

```sql
fields @timestamp, metadata.performance.duration
| filter metadata.context = "ImageService.transformImage"
| stats avg(metadata.performance.duration) by bin(5m)
```

**3. 가장 느린 요청 Top 10:**

```sql
fields @timestamp, message, metadata.performance.duration
| filter metadata.context = "ImageService.transformImage"
| sort metadata.performance.duration desc
| limit 10
```

---

## 🎯 현재 구현된 모니터링

✅ **완료된 항목**:

1. **Sentry 통합**: 에러 추적, 성능 모니터링, Profiling
2. **헬스체크**: Database, Redis, Memory, Disk 상태 확인
3. **구조화된 로깅**: JSON 로그 + Sentry Breadcrumbs
4. **Slack 알림**: Sentry를 통한 실시간 에러 알림
5. **PM2 로그**: 실시간 로그 확인

## 🔄 선택적 추가 모니터링

필요시 추가로 구현 가능한 옵션:

1. **CloudWatch Logs**: AWS CloudWatch Logs로 로그 전송 (아래 섹션 참조)
2. **Prometheus + Grafana**: 커스텀 메트릭 대시보드
3. **Uptime Monitoring**: 외부 서비스 상태 확인 (Uptime Robot, Pingdom)
4. **APM 확장**: New Relic, Datadog 등 추가 도구 통합

---

## ❓ 트러블슈팅

### 헬스체크 실패

**증상**: `/health` 엔드포인트가 503 반환

**원인 및 해결**:

1. **Database 연결 실패**
   - PostgreSQL URL 확인: `POSTGRES_URL` 환경 변수
   - 네트워크 연결 확인

2. **메모리 부족**
   - 인스턴스 메모리 증설 고려
   - Sharp concurrency 설정 조정

### 로그가 보이지 않음

**증상**: 로그가 출력되지 않음

**해결**:

1. 환경 변수 확인: `ENVIRONMENT` 값 확인
2. LoggerService가 올바르게 주입되었는지 확인
3. PM2 로그 파일 권한 확인

### CloudWatch Logs 미전송

**증상**: CloudWatch에 로그가 나타나지 않음

**해결**:

1. IAM 역할 확인: EC2에 CloudWatch 쓰기 권한 필요
2. CloudWatch Agent 상태 확인
3. 로그 그룹/스트림 존재 여부 확인

---

## 📚 참고 자료

### 공식 문서

- [Sentry NestJS Integration](https://docs.sentry.io/platforms/javascript/guides/nestjs/)
- [Sentry Performance Monitoring](https://docs.sentry.io/platforms/javascript/guides/nestjs/tracing/)
- [Sentry Profiling](https://docs.sentry.io/platforms/javascript/guides/nestjs/profiling/)
- [NestJS Terminus (Health Checks)](https://docs.nestjs.com/recipes/terminus)
- [PM2 Log Management](https://pm2.keymetrics.io/docs/usage/log-management/)

### 선택적 참고 자료

- [AWS CloudWatch Agent](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/Install-CloudWatch-Agent.html) (CloudWatch 사용 시)
- [Prometheus NestJS](https://docs.nestjs.com/recipes/prometheus) (Prometheus 사용 시)

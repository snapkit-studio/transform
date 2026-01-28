# Image-Proxy Load Testing

Docker 기반 EC2 환경 재현 및 HTTP 부하 테스트 시스템

## 🎯 개요

t3a.medium EC2 스펙 (2 vCPU, 4GB RAM)을 Docker로 재현하여
로컬 또는 프로덕션 환경에서 부하 테스트를 실행합니다.

**테스트 방식**:

- ✅ 실제 HTTP 요청 기반
- ✅ autocannon 부하 테스트 도구
- ✅ Docker로 EC2 환경 재현
- ✅ 로컬 또는 프로덕션 선택 가능

---

## 🚀 빠른 시작

### 1. 필수 패키지 설치

```bash
# autocannon 설치
pnpm add -D autocannon @types/autocannon
```

### 2. 환경 변수 설정

`.env.production` 파일 생성:

```bash
# AWS
AWS_REGION=ap-northeast-2
AWS_S3_BUCKET=your-bucket
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret

# Database
DATABASE_HOST=your-db-host
DATABASE_PORT=5432
DATABASE_USER=your-user
DATABASE_PASSWORD=your-password
DATABASE_NAME=your-database

# Redis
REDIS_URL=redis://redis:6379
```

### 3. 테스트 이미지 준비

S3에 다음 이미지를 업로드:

```
s3://your-bucket/test-org/small.jpg   (~100KB)
s3://your-bucket/test-org/medium.jpg  (~1MB)
s3://your-bucket/test-org/large.jpg   (~10MB)
```

### 4. Docker 환경 시작

```bash
# Docker 컨테이너 시작
bash scripts/start-benchmark-docker.sh

# 또는 수동으로
pnpm docker:benchmark:up
```

### 5. 부하 테스트 실행

```bash
# Docker 환경 테스트
pnpm benchmark:docker

# 프로덕션 환경 테스트
pnpm benchmark:prod
```

---

## 📊 테스트 종류

### 1️⃣ HTTP Load Test

다양한 변환 시나리오에 대한 부하 테스트

**시나리오**:

- **resize-webp**: 기본 리사이즈 + WebP
- **resize-avif**: 리사이즈 + AVIF (고압축)
- **thumbnail**: 썸네일 생성
- **high-res**: 고해상도 + DPR
- **complex**: 복합 변환 (blur + grayscale)

**측정 항목**:

- 평균/최소/최대 응답 시간
- P50/P95/P99 백분위수
- 처리량 (requests/sec)
- 에러율

### 2️⃣ Concurrent Requests Test

동시 연결 수 증가에 따른 성능 변화

**테스트 레벨**: 1, 5, 10, 20, 50 concurrent connections

**분석**:

- 레이턴시 증가율
- 처리량 변화
- 에러 발생 패턴
- 시스템 한계 파악

### 3️⃣ Real-World Scenarios

실제 사용 패턴 시뮬레이션

**Page Load**:

- 10개 이미지 동시 로드
- Hero 이미지 1개 + 썸네일 9개
- 총 로딩 시간 측정

**Device Scenarios**:

- Mobile (800px, DPR 2)
- Desktop (1920px, DPR 1)
- Retina (1920px, DPR 3)

---

## 🐳 Docker 환경

### 스펙

- **CPU**: 2 cores (t3a.medium 재현)
- **Memory**: 4GB (reservation: 3GB)
- **Network**: bridge
- **Dependencies**: Redis 7

### Docker 명령어

```bash
# 컨테이너 시작
pnpm docker:benchmark:up

# 컨테이너 중지
pnpm docker:benchmark:down

# 로그 확인
pnpm docker:benchmark:logs

# 상태 확인
docker stats asset-transform-benchmark
```

---

## 📈 결과

### 결과 파일 위치

```
benchmark/results/
├── load-test-docker-1234567890.md      # Docker 테스트 결과
├── load-test-docker-latest.md          # 최신 Docker 결과
├── load-test-production-1234567890.md  # 프로덕션 결과
└── load-test-production-latest.md      # 최신 프로덕션 결과
```

### 리포트 내용

1. **System Information**: CPU, 메모리, Node.js 버전
2. **HTTP Load Test Results**: 시나리오별 성능
3. **Concurrent Requests**: 동시성 테스트
4. **Real-World Scenarios**: 실제 사용 패턴
5. **Recommendations**: 성능 개선 권장사항

---

## 🔧 설정

### benchmark/config/endpoints.config.ts

```typescript
// 타겟 환경
export const BENCHMARK_TARGETS = {
  docker: { baseUrl: 'http://localhost:3000' },
  production: { baseUrl: 'https://cdn.snapkit.studio' },
};

// 테스트 이미지
export const TEST_IMAGES = {
  small: '/image/test-org/small.jpg',
  medium: '/image/test-org/medium.jpg',
  large: '/image/test-org/large.jpg',
};
```

### 테스트 파라미터 수정

```bash
# 테스트 지속 시간 조정
TEST_DURATION=60 pnpm benchmark:docker

# 동시 연결 수 조정
CONCURRENCY=100 pnpm benchmark:docker
```

---

## 🎯 성능 기준

### 목표 성능 (Docker 환경)

| 변환        | 목표 시간 | 목표 처리량 |
| ----------- | --------- | ----------- |
| resize-webp | < 300ms   | > 3 req/s   |
| resize-avif | < 600ms   | > 1.5 req/s |
| thumbnail   | < 200ms   | > 5 req/s   |

### 동시성 목표

| Concurrent | 목표 P95 | 에러율 |
| ---------- | -------- | ------ |
| 10         | < 500ms  | < 1%   |
| 20         | < 1000ms | < 5%   |
| 50         | < 2000ms | < 10%  |

---

## 🐛 트러블슈팅

### Docker 시작 실패

```bash
# 기존 컨테이너 정리
docker-compose -f docker-compose.benchmark.yml down -v

# 이미지 재빌드
docker-compose -f docker-compose.benchmark.yml build --no-cache

# 재시작
bash scripts/start-benchmark-docker.sh
```

### 테스트 이미지 404 에러

S3에 테스트 이미지를 업로드하세요:

```bash
aws s3 cp small.jpg s3://your-bucket/test-org/small.jpg
aws s3 cp medium.jpg s3://your-bucket/test-org/medium.jpg
aws s3 cp large.jpg s3://your-bucket/test-org/large.jpg
```

### 높은 에러율

1. 리소스 제한 확인: `docker stats asset-transform-benchmark`
2. 로그 확인: `pnpm docker:benchmark:logs`
3. DB 연결 확인
4. Redis 연결 확인

---

## 📚 참고 자료

- [autocannon](https://github.com/mcollina/autocannon)
- [Docker Compose](https://docs.docker.com/compose/)
- [Sharp Performance](https://sharp.pixelplumbing.com/performance)
- [AWS t3a.medium](https://aws.amazon.com/ec2/instance-types/t3/)

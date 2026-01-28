# LoggerService 사용 가이드

## 📖 개요

asset-transform는 고성능 JSON 로거인 **pino**를 사용하여 구조화된 로깅을 제공합니다.

### 주요 기능

- ✅ 구조화된 JSON 로깅
- ✅ 자동 민감 정보 제거 (redaction)
- ✅ Child logger를 통한 컨텍스트별 로깅
- ✅ 성능 측정 타이머
- ✅ 자동 포맷팅 (duration, size)
- ✅ Sentry 통합 유지

---

## 🚀 기본 사용법

### 1. 서비스에서 주입받기

```typescript
import { Injectable } from '@nestjs/common';
import { LoggerService } from '@/logger/logger.service';

@Injectable()
export class ImageService {
  constructor(private readonly logger: LoggerService) {}

  async processImage(imageKey: string) {
    this.logger.log('이미지 처리 시작', {
      context: 'ImageService',
      imageKey,
    });
  }
}
```

### 2. 기본 로그 레벨

```typescript
// info 레벨
this.logger.log('일반 정보 로그', { context: 'MyService' });

// error 레벨
this.logger.error('에러 발생', {
  context: 'MyService',
  error: {
    message: error.message,
    stack: error.stack,
  },
});

// warn 레벨
this.logger.warn('경고 메시지', { context: 'MyService' });

// debug 레벨
this.logger.debug('디버깅 정보', { context: 'MyService' });

// verbose 레벨 (trace)
this.logger.verbose('상세 로그', { context: 'MyService' });
```

---

## 🎯 고급 기능

### 1. Child Logger (권장!)

#### 컴포넌트별 로거

```typescript
export class ImageService {
  private readonly componentLogger: Logger;

  constructor(private readonly logger: LoggerService) {
    // 컴포넌트별 로거 생성 - 모든 로그에 component가 자동 포함
    this.componentLogger = this.logger.forComponent('ImageService');
  }

  async processImage(imageKey: string) {
    // component: 'ImageService'가 자동으로 포함됨
    this.componentLogger.info({ imageKey }, '이미지 처리 시작');
  }
}
```

#### 요청별 로거

```typescript
async handleRequest(req: FastifyRequest, imageKey: string) {
  // 요청별 로거 생성 - requestId가 자동 포함
  const reqLogger = this.logger.forRequest(req.id, {
    organizationId: 'org-123'
  });

  reqLogger.info({ imageKey }, '요청 처리 시작');

  // ... 처리 로직

  reqLogger.info({ duration: 150 }, '요청 처리 완료');
  // 모든 로그에 requestId, organizationId가 자동 포함됨
}
```

#### 이미지 처리별 로거

```typescript
async transformImage(imageKey: string, format: string) {
  // 이미지 처리별 로거 - imageKey, transform, component가 자동 포함
  const imgLogger = this.logger.forImageProcessing(imageKey, format);

  imgLogger.info({ width: 800 }, 'Resize 시작');
  // ... 처리
  imgLogger.info({ duration: 150 }, 'Resize 완료');
}
```

### 2. 성능 측정 타이머

```typescript
async processImage(imageKey: string) {
  // 타이머 시작
  const timer = this.logger.startTimer();

  // ... 이미지 처리 로직

  // 자동으로 duration 계산되어 로그에 포함
  this.logger.log('이미지 처리 완료', timer.end({
    imageKey,
    format: 'webp',
    size: 2621440 // bytes
  }));

  // 출력:
  // {
  //   "imageKey": "org/image.jpg",
  //   "format": "webp",
  //   "size": "2.50MB",        // 자동 포맷팅
  //   "sizeBytes": 2621440,    // 원본 값 유지
  //   "duration": "150ms",     // 자동 포맷팅
  //   "durationMs": 150,       // 원본 값 유지
  //   "msg": "이미지 처리 완료"
  // }
}
```

### 3. 자동 Serializers

#### Error 객체

```typescript
try {
  await processImage();
} catch (err) {
  // err 객체가 자동으로 직렬화됨 (stack, message, name 포함)
  this.logger.error({ err }, '이미지 처리 실패');
}
```

#### Request/Response 객체

```typescript
async handleRequest(req: FastifyRequest, res: FastifyReply) {
  // req, res 객체가 자동으로 필요한 필드만 직렬화됨
  this.logger.info({ req, res }, '요청 완료');

  // 출력:
  // {
  //   "req": {
  //     "id": "req-abc123",
  //     "method": "GET",
  //     "url": "/cdn/v1/image/org/test.jpg",
  //     "query": { "w": "800" },
  //     "headers": {
  //       "user-agent": "Mozilla/5.0...",
  //       "x-forwarded-for": "1.2.3.4"
  //     }
  //   },
  //   "res": {
  //     "statusCode": 200
  //   }
  // }
}
```

### 4. 로그 레벨 동적 변경

```typescript
// 현재 레벨 확인
const currentLevel = this.logger.getLevel(); // 'info'

// 디버깅을 위해 일시적으로 레벨 변경
this.logger.setLevel('debug');

// ... 디버깅

// 원래 레벨로 복구
this.logger.setLevel('info');

// 특정 레벨 활성화 여부 확인
if (this.logger.isLevelEnabled('debug')) {
  // debug 로그가 출력되는 경우에만 실행
  const debugInfo = expensiveDebugOperation();
  this.logger.debug({ debugInfo }, 'Debug info');
}
```

---

## 🔒 보안: 자동 민감 정보 제거

다음 경로의 값은 자동으로 `[REDACTED]`로 치환됩니다:

```typescript
// ❌ 로그에 노출되지 않음
this.logger.info(
  {
    req: {
      headers: {
        authorization: 'Bearer secret-token', // → [REDACTED]
      },
    },
    awsAccessKeyId: 'AKIA...', // → [REDACTED]
    password: 'secret123', // → [REDACTED]
  },
  'Request received',
);
```

**제거되는 필드:**

- `req.headers.authorization`
- `req.headers["x-snapkit-api-key"]`
- `awsAccessKeyId`, `awsSecretAccessKey`
- `s3.credentials`
- `*.password`, `*.token`, `*.apiKey`

---

## 📊 실전 예시

### ImageService 완전한 예시

```typescript
import { Injectable } from '@nestjs/common';
import { LoggerService } from '@/logger/logger.service';
import { Logger } from 'pino';
import { FastifyRequest } from 'fastify';

@Injectable()
export class ImageService {
  private readonly componentLogger: Logger;

  constructor(private readonly logger: LoggerService) {
    this.componentLogger = this.logger.forComponent('ImageService');
  }

  async transformImage(
    req: FastifyRequest,
    imageKey: string,
    transformParams: TransformParams,
  ) {
    // 1. 요청별 로거 생성
    const reqLogger = this.logger.forRequest(req.id, {
      organizationId: transformParams.organizationId,
    });

    // 2. 성능 측정 시작
    const timer = this.logger.startTimer();

    try {
      reqLogger.info(
        {
          imageKey,
          transform: transformParams.format,
          width: transformParams.width,
        },
        '이미지 변환 시작',
      );

      // 3. S3에서 이미지 가져오기
      const fetchTimer = this.logger.startTimer();
      const image = await this.s3Service.getImage(imageKey);
      reqLogger.debug(fetchTimer.end(), 'S3 fetch 완료');

      // 4. 이미지 변환
      const transformTimer = this.logger.startTimer();
      const result = await this.sharp(image.buffer)
        .resize(transformParams.width)
        .toFormat(transformParams.format)
        .toBuffer();

      reqLogger.info(
        transformTimer.end({
          originalSize: image.buffer.length,
          transformedSize: result.length,
        }),
        '이미지 변환 완료',
      );

      // 5. 전체 처리 완료
      reqLogger.info(
        timer.end({
          format: transformParams.format,
          size: result.length,
        }),
        '이미지 처리 완료',
      );

      return result;
    } catch (err) {
      // 에러 로깅 (err 자동 직렬화)
      reqLogger.error(
        {
          err,
          imageKey,
          transform: transformParams,
        },
        '이미지 처리 실패',
      );
      throw err;
    }
  }
}
```

**출력 예시 (JSON):**

```json
{
  "level": "info",
  "time": 1699564800000,
  "service": "asset-transform",
  "env": "production",
  "requestId": "req-abc123",
  "organizationId": "org-123",
  "imageKey": "org-123/image.jpg",
  "transform": "webp",
  "format": "webp",
  "size": "2.50MB",
  "sizeBytes": 2621440,
  "duration": "150ms",
  "durationMs": 150,
  "msg": "이미지 처리 완료"
}
```

---

## 🎨 개발 환경 vs 프로덕션

### 개발 환경

```bash
# pino-pretty로 컬러풀하고 읽기 쉬운 출력
[2024-01-01 12:00:00] INFO (ImageService): 이미지 처리 완료
    imageKey: "org/image.jpg"
    duration: "150ms"
    size: "2.50MB"
```

### 프로덕션

```json
{
  "level": "info",
  "time": 1699564800000,
  "service": "asset-transform",
  "env": "production",
  "imageKey": "org/image.jpg",
  "duration": "150ms",
  "durationMs": 150,
  "size": "2.50MB",
  "sizeBytes": 2621440,
  "msg": "이미지 처리 완료"
}
```

---

## 💡 베스트 프랙티스

### ✅ DO

```typescript
// 1. Child logger 사용
const reqLogger = this.logger.forRequest(req.id);
reqLogger.info({ imageKey }, 'Processing');

// 2. 구조화된 메타데이터
this.logger.info(
  {
    imageKey,
    width: 800,
    format: 'webp',
  },
  'Image processed',
);

// 3. 타이머 활용
const timer = this.logger.startTimer();
// ... process
this.logger.info(timer.end({ imageKey }), 'Done');

// 4. Error serializer 활용
this.logger.error({ err }, 'Failed');
```

### ❌ DON'T

```typescript
// 1. 문자열 연결 사용하지 말 것
this.logger.info(`Processing ${imageKey}`); // ❌

// 2. 민감 정보 직접 로깅
this.logger.info({ apiKey: 'secret' }); // ❌ (자동 제거되지만 피할 것)

// 3. Error를 문자열로 변환
this.logger.error(error.toString()); // ❌
// 대신: this.logger.error({ err: error }) ✅

// 4. 과도한 로깅
for (const item of items) {
  this.logger.debug({ item }); // ❌ 성능 저하
}
// 대신: this.logger.debug({ itemCount: items.length }) ✅
```

---

## 🔧 환경 변수

```bash
# 로그 레벨 설정 (기본: info)
LOG_LEVEL=debug

# 환경 설정 (기본: development)
NODE_ENV=production
```

---

## 📚 참고 자료

- [Pino 공식 문서](https://getpino.io/)
- [Pino Best Practices](https://github.com/pinojs/pino/blob/master/docs/best-practices.md)
- [Fastify Logger Integration](https://www.fastify.io/docs/latest/Reference/Logging/)

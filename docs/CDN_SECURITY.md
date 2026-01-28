# CDN 보안 아키텍처

## 개요

Image-Proxy CDN은 **경로 기반 보안 검증**을 통해 악의적인 요청으로부터 시스템을 보호합니다.

## 보안 레이어

### 1. ResourceRouterMiddleware (경로 보안 검증)

모든 `/cdn/v1/*` 요청에 적용되는 미들웨어로, 다음 보안 검증을 수행합니다:

### 2. IpFilterGuard (IP 필터링)

모든 CDN 요청에 전역으로 적용되는 Guard로, IP 기반 접근 제어를 수행합니다:

#### 검증 항목

1. **경로 순회 공격 방어 (Path Traversal)**
   - `../`, `.\`, `./` 패턴 차단
   - URL 인코딩된 경로 순회 패턴 차단 (`%2e%2e`, `%2f`, `%5c`)
   - NULL byte injection 차단 (`\0`)

2. **XSS 공격 방어**
   - `<script>`, `<iframe>` 태그 차단
   - `javascript:` 프로토콜 차단
   - 이벤트 핸들러 패턴 차단 (`onclick=`, `onerror=` 등)

3. **조직명 형식 검증**
   - 길이: 3~63자
   - 허용 문자: 알파벳, 숫자, 하이픈(`-`), 언더스코어(`_`)
   - 특수 문자 및 공백 차단

4. **경로 길이 제한**
   - 최대 1024자 (DoS 방어)

5. **경로 깊이 제한**
   - 최대 10단계 (과도한 중첩 방어)

#### IP 필터링 기능

1. **Blacklist 모드**
   - 특정 IP 주소를 차단
   - 환경 변수: `IP_BLACKLIST=192.168.1.100,10.0.0.50`

2. **Whitelist 모드**
   - 특정 IP 주소만 허용 (나머지 모두 차단)
   - 환경 변수: `IP_WHITELIST=192.168.1.1,10.0.0.1`
   - **주의**: Whitelist가 설정되면 Blacklist는 무시됨

3. **CloudFront 연동**
   - CloudFront-Viewer-Address 헤더에서 실제 클라이언트 IP 추출
   - IP 추출 우선순위:
     1. CloudFront-Viewer-Address (최우선)
     2. X-Forwarded-For (2순위)
     3. Fastify request.ip (Fallback)

4. **IPv6 지원**
   - IPv6-mapped IPv4 주소 (`::ffff:` 접두사) 자동 처리

## 구현 상세

### 경로 보안 유틸리티

위치: `src/common/utils/path-security.utils.ts`

주요 함수:

```typescript
// 경로 순회 공격 탐지
hasPathTraversal(path: string): boolean

// 위험한 특수 문자 탐지
hasDangerousCharacters(path: string): boolean

// Organization ID 형식 검증
isValidOrganizationId(organizationId: string): boolean

// 경로 길이 검증
isValidPathLength(path: string): boolean

// 경로 깊이 검증
isValidPathDepth(path: string): boolean

// 통합 검증 (예외 발생)
validateCdnPath(path: string): void
```

### 미들웨어 통합

위치: `src/cdn/middleware/resource-router.middleware.ts`

```typescript
@Injectable()
export class ResourceRouterMiddleware implements NestMiddleware {
  use(req: FastifyRequest['raw'], _res: FastifyReply['raw'], next: () => void) {
    const originalUrl = req.url || '';

    // /cdn/v1/ 요청만 처리
    if (!originalUrl.startsWith('/cdn/v1/')) {
      return next();
    }

    const urlWithoutQuery = originalUrl.split('?')[0];

    // 🔒 보안 검증
    try {
      validateCdnPath(urlWithoutQuery);
    } catch (error) {
      // 검증 실패 시 로그 남기고 예외 전파
      this.logger.warn(`경로 보안 검증 실패: ${urlWithoutQuery}`, error);
      throw error;
    }

    // 확장자 기반 리소스 타입 추출 및 라우팅
    // ...
  }
}
```

### IP 필터 Guard

위치: `src/common/guards/ip-filter.guard.ts`

주요 메서드:

```typescript
@Injectable()
export class IpFilterGuard implements CanActivate {
  constructor(private configService: ConfigService) {
    // IP_WHITELIST, IP_BLACKLIST 환경 변수에서 IP 목록 로드
  }

  canActivate(context: ExecutionContext): boolean {
    const clientIp = this.getClientIp(request);

    // Whitelist 우선 확인
    if (whitelistPatterns.length > 0) {
      if (!isWhitelisted) throw new ForbiddenException();
    }

    // Blacklist 확인
    if (isBlacklisted) throw new ForbiddenException();

    return true;
  }

  private getClientIp(request: FastifyRequest): string {
    // 1. CloudFront-Viewer-Address (우선)
    // 2. X-Forwarded-For (2순위)
    // 3. request.ip (Fallback)
  }
}
```

### CDN 모듈 설정

위치: `src/cdn/cdn.module.ts`

```typescript
@Module({
  imports: [
    ConfigModule,
    ImageModule,
    VideoModule,
    AudioModule,
    DocumentModule,
    FontModule,
  ],
  providers: [
    ResourceRouterMiddleware,
    // IP 필터링 Guard (전역 적용)
    {
      provide: APP_GUARD,
      useClass: IpFilterGuard,
    },
  ],
  exports: [ImageModule, VideoModule, AudioModule, DocumentModule, FontModule],
})
export class CdnModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // 경로 보안 검증 미들웨어
    consumer.apply(ResourceRouterMiddleware).forRoutes('/cdn/v1/*');
  }
}
```

## 보안 검증 흐름

```
┌─────────────────────────────────────────────────────────────┐
│  1. 클라이언트 요청                                          │
│  GET /cdn/v1/snapkit-org/project/image.jpg?w=800            │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  2. IpFilterGuard (전역 Guard)                               │
│  - CloudFront-Viewer-Address에서 실제 IP 추출               │
│  - Whitelist 확인 (설정 시)                                 │
│  - Blacklist 확인                                            │
│  - 차단된 IP → 403 Forbidden                                │
└────────────────────────┬────────────────────────────────────┘
                         │ (IP 허용)
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  3. ResourceRouterMiddleware                                 │
│  - 경로 길이 검증 (≤ 1024자)                                │
│  - 경로 깊이 검증 (≤ 10단계)                                │
│  - 경로 순회 공격 탐지 (../, .\ 등)                         │
│  - XSS 패턴 탐지 (<script>, javascript: 등)                 │
│  - Organization ID 형식 검증 (3~63자, 알파벳/숫자/하이픈/언더스코어)  │
└────────────────────────┬────────────────────────────────────┘
                         │ (검증 통과)
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  4. 확장자 기반 라우팅                                       │
│  - .jpg → /cdn/v1/image/snapkit-org/project/image.jpg       │
│  - ImageController로 전달                                    │
└─────────────────────────────────────────────────────────────┘
```

## 환경 변수 설정

### IP 필터링

```bash
# .env.development 또는 .env

# Blacklist: 특정 IP 주소 차단 (쉼표로 구분)
IP_BLACKLIST=192.168.1.100,10.0.0.50

# Whitelist: 특정 IP 주소만 허용 (쉼표로 구분)
# 주의: Whitelist 설정 시 나머지 모든 IP는 자동 차단
IP_WHITELIST=192.168.1.1,10.0.0.1
```

**사용 예시**:

```bash
# Blacklist 모드 (특정 IP 차단)
IP_BLACKLIST=192.168.1.100,10.0.0.50
# 결과: 192.168.1.100, 10.0.0.50 차단, 나머지 허용

# Whitelist 모드 (특정 IP만 허용)
IP_WHITELIST=192.168.1.1,10.0.0.1
# 결과: 192.168.1.1, 10.0.0.1만 허용, 나머지 모두 차단

# 둘 다 비어있으면 모든 IP 허용 (기본값)
IP_BLACKLIST=
IP_WHITELIST=
```

## 에러 응답

보안 검증 실패 시 다음과 같은 형식으로 응답합니다:

### IP 필터링 차단

```json
{
  "statusCode": 403,
  "message": "접근이 거부되었습니다."
}
```

### 경로 순회 공격 탐지

```json
{
  "statusCode": 400,
  "message": "Path traversal detected. Invalid path.",
  "error": "Bad Request",
  "code": "PATH_TRAVERSAL"
}
```

### XSS 패턴 탐지

```json
{
  "statusCode": 400,
  "message": "Dangerous characters detected in path.",
  "error": "Bad Request",
  "code": "DANGEROUS_CHARACTERS"
}
```

### Organization ID 형식 오류

```json
{
  "statusCode": 400,
  "message": "Invalid organization ID format. Organization ID must be 3-63 characters and contain only letters, numbers, hyphens, and underscores.",
  "error": "Bad Request",
  "code": "INVALID_ORGANIZATION_ID",
  "details": {
    "organizationId": "ab"
  }
}
```

### 경로 길이 초과

```json
{
  "statusCode": 400,
  "message": "Path is too long. Maximum allowed length is 1024 characters.",
  "error": "Bad Request",
  "code": "PATH_TOO_LONG"
}
```

### 경로 깊이 초과

```json
{
  "statusCode": 400,
  "message": "Path depth exceeds maximum allowed depth of 10.",
  "error": "Bad Request",
  "code": "PATH_TOO_DEEP"
}
```

## 테스트

### 테스트 파일

- `src/common/utils/__tests__/path-security.utils.test.ts` - 경로 보안 유틸리티 테스트 (21 tests)
- `src/cdn/middleware/__tests__/resource-router.middleware.test.ts` - 미들웨어 통합 테스트 (17 tests)
- `src/common/guards/__tests__/ip-filter.guard.spec.ts` - IP 필터 Guard 테스트 (20 tests)

### 실행

```bash
# 경로 보안 관련 테스트만 실행
npx vitest run src/common/utils/__tests__/path-security.utils.test.ts src/cdn/middleware/__tests__/resource-router.middleware.test.ts

# IP 필터 테스트 실행
npx vitest run src/common/guards/__tests__/ip-filter.guard.spec.ts

# 전체 보안 테스트 실행 (58 tests)
npx vitest run src/common/utils/__tests__/path-security.utils.test.ts src/cdn/middleware/__tests__/resource-router.middleware.test.ts src/common/guards/__tests__/ip-filter.guard.spec.ts

# 전체 테스트 실행
pnpm test
```

### 테스트 커버리지

**경로 보안 (38 tests)**:

- ✅ 경로 순회 공격 방어
- ✅ XSS 공격 방어
- ✅ 조직명 형식 검증
- ✅ 경로 길이 제한
- ✅ 경로 깊이 제한
- ✅ NULL byte injection 방어
- ✅ 정상 요청 처리
- ✅ 확장자 기반 라우팅
- ✅ 쿼리 파라미터 처리

**IP 필터링 (20 tests)**:

- ✅ Blacklist IP 차단
- ✅ Whitelist IP 허용
- ✅ Whitelist 우선 적용
- ✅ IPv6 지원 (::ffff: 접두사)
- ✅ CloudFront-Viewer-Address 우선 사용
- ✅ X-Forwarded-For Fallback
- ✅ request.ip Fallback
- ✅ 공백 및 특수 문자 처리

## 모니터링

### 로그

보안 검증 실패 시 다음과 같이 로그가 남습니다:

```
[ResourceRouterMiddleware] WARN 경로 보안 검증 실패: /cdn/v1/org/../etc/passwd.jpg
[ResourceRouterMiddleware] WARN Path traversal detected. Invalid path.
```

### 권장 사항

1. **로그 수집**: Sentry나 CloudWatch에서 보안 검증 실패 로그 모니터링
2. **알림 설정**: 반복적인 보안 검증 실패 시 알림 발송
3. **IP 차단**: 악의적인 요청이 지속되는 IP는 별도 차단 고려

## 향후 개선 사항

추가 보안 강화가 필요한 경우 다음을 고려할 수 있습니다:

### Rate Limiting (선택사항)

- @nestjs/throttler 패키지 활용
- Redis 기반 분산 Rate Limiting
- IP별, 조직별 요청 제한

### WAF (Web Application Firewall)

- CloudFront WAF 활용
- 지리적 차단
- DDoS 방어

## 참고 자료

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Path Traversal Attack](https://owasp.org/www-community/attacks/Path_Traversal)
- [XSS (Cross-Site Scripting)](https://owasp.org/www-community/attacks/xss/)

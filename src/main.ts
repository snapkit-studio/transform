// For Sentry setup
import './instrument';

// For Environment (API와 동일한 패턴)
import { config } from 'dotenv';
config({
  path: process.env.ENVIRONMENT === 'development' ? '.env.development' : '.env',
});

import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from './app.module';
import { TransformValidationExceptionFilter } from './common/filters/transform-validation-exception.filter';
import { rewriteCdnUrl } from './common/utils/url-rewriter.utils';
import { LoggerService } from './logger/logger.service';

declare const module: any;

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      querystringParser: (str) => {
        return Object.fromEntries(new URLSearchParams(str));
      },
      /**
       * 🔄 URL 재작성: 확장자 기반 리소스 타입 자동 주입
       *
       * 처리 로직:
       * 1. 확장자 있음: resourceType 주입 → 해당 컨트롤러 처리
       *    예시: /cdn/v1/user-s3/image.jpg → /cdn/v1/user-s3/image/image.jpg
       *
       * 2. 확장자 없음: '_unknown_' 마커 주입 → UnknownController 처리
       *    예시: /cdn/v1/user-s3/image → /cdn/v1/user-s3/_unknown_/image
       *    - UnknownService가 S3에서 파일을 1회 다운로드
       *    - Content-Type을 3단계로 결정 (확장자 → S3 metadata → Magic number)
       *    - 결정된 resourceType에 따라 적절한 서비스로 전달 (중복 다운로드 없음)
       */
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      rewriteUrl: (req) => rewriteCdnUrl((req.url as string) ?? ''),
      // 성능 최적화 설정
      maxParamLength: 100,
      // 120초 타임아웃 설정
      // 이유: CloudFront Response timeout(120초)과 동일하게 설정
      // 대용량 파일 스트리밍 시 안정적인 처리 시간 확보
      connectionTimeout: 120000,
      // CloudFront Keep-alive timeout(120초)보다 10초 여유 확보
      keepAliveTimeout: 130000,
      // 메모리 제한
      maxRequestsPerSocket: 100,
    }),
  );
  const configService: ConfigService = app.get(ConfigService);
  const environment = configService.get<string>('ENVIRONMENT');

  // 환경별 포트 하드코딩 (PORT 환경변수 제거)
  const port = environment === 'production' ? 80 : 4001;

  // CORS 설정 - HEAD 요청의 Content-Length 헤더 접근 허용
  // Use CORS_ORIGINS environment variable or default to localhost
  const corsOriginsEnv = configService.get<string>('CORS_ORIGINS');
  const allowedOrigins = corsOriginsEnv
    ? corsOriginsEnv.split(',').map((origin) => origin.trim())
    : ['http://localhost:3000', 'http://127.0.0.1:3000'];

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'HEAD', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    exposedHeaders: ['Content-Length', 'Content-Type'],
    credentials: false,
  });

  // 커스텀 Logger 설정
  const logger = app.get(LoggerService);
  app.useLogger(logger);

  // Exception Filters 등록
  app.useGlobalFilters(new TransformValidationExceptionFilter());

  // 애플리케이션 시작 로그
  logger.log('Image-Proxy 시작', {
    context: 'Bootstrap',
    environment,
    port,
  });

  // NestJS 앱이 Fastify 기반이라면, Fastify가 0.0.0.0을 명시적으로 바인딩하지 않으면 외부 접속 불가함
  await app.listen(
    port,
    environment === 'production' ? '0.0.0.0' : 'localhost',
  );

  // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
  if (module.hot) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    module.hot.accept();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    module.hot.dispose(() => app.close());
  }
}
void bootstrap();

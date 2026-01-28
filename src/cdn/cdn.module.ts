import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ImageModule } from './image/image.module';
import { VideoModule } from './video/video.module';
import { AudioModule } from './audio/audio.module';
import { DocumentModule } from './document/document.module';
import { FontModule } from './font/font.module';
import { IconModule } from './icon/icon.module';
// import { ModelModule } from './model/model.module'; // ⏸️ 비활성화: 구현 미완성
import { LottieModule } from './lottie/lottie.module';
import { MarkdownModule } from './markdown/markdown.module';
import { SpreadsheetModule } from './spreadsheet/spreadsheet.module';
import { CdnRequestLoggerMiddleware } from './middlewares/cdn-request-logger.middleware';
import { UnknownModule } from './base/unknown.module';

/**
 * CDN 루트 모듈
 * 모든 리소스 타입 (image, video, audio, document, font, icon, model, lottie)을 관리
 *
 * 처리 흐름:
 * 1. main.ts rewriteUrl: URL 재작성 (resourceType 자동 주입)
 * 2. CdnRequestLoggerMiddleware: CDN 요청 로깅 및 모니터링
 * 3. IpFilterGuard: IP Whitelist/Blacklist 필터링 (전역 적용) - AppModule에서 전역 등록
 *
 * Note: Guard 대신 Middleware 사용 (Fastify에서 Guard가 작동하지 않는 문제 해결)
 */
@Module({
  imports: [
    ConfigModule,
    ImageModule,
    VideoModule,
    AudioModule,
    DocumentModule,
    FontModule,
    IconModule,
    // ModelModule, // ⏸️ 비활성화: 구현 미완성
    LottieModule,
    MarkdownModule,
    SpreadsheetModule,
    UnknownModule, // ⚙️ _unknown_ 마커 처리용
  ],
  providers: [CdnRequestLoggerMiddleware],
  exports: [
    ImageModule,
    VideoModule,
    AudioModule,
    DocumentModule,
    FontModule,
    IconModule,
    // ModelModule, // ⏸️ 비활성화: 구현 미완성
    LottieModule,
    MarkdownModule,
    SpreadsheetModule,
    UnknownModule, // ⚙️ _unknown_ 마커 처리용
  ],
})
export class CdnModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(CdnRequestLoggerMiddleware)
      .forRoutes({ path: 'cdn/v1/*', method: RequestMethod.ALL });
  }
}

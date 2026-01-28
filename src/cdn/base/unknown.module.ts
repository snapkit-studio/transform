import { S3Service } from '@/infrastructure/aws/s3.service';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AudioModule } from '../audio/audio.module';
import { DocumentModule } from '../document/document.module';
import { FontModule } from '../font/font.module';
import { IconModule } from '../icon/icon.module';
import { ImageModule } from '../image/image.module';
import { LottieModule } from '../lottie/lottie.module';
import { MarkdownModule } from '../markdown/markdown.module';
import { SpreadsheetModule } from '../spreadsheet/spreadsheet.module';
import { VideoModule } from '../video/video.module';
import { UnknownController } from './unknown.controller';
import { UnknownService } from './unknown.service';
import { UrlTransformController } from './url-transform.controller';

import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';

/**
 * Unknown Resource Type Module
 *
 * `_unknown_` 마커를 가진 요청을 처리하기 위한 모듈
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
    LottieModule,
    MarkdownModule,
    SpreadsheetModule,
  ],
  controllers: [UnknownController, UrlTransformController],
  providers: [
    UnknownService,
    S3Service,
    ErrorHandlerService,
    PerformanceMonitorService,
  ],
  exports: [UnknownService],
})
export class UnknownModule {}

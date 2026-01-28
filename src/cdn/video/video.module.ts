import { S3Service } from '@/infrastructure/aws/s3.service';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { VideoTransformParser } from './libs/parsers/video-transform-parser';
import { VideoController } from './video.controller';
import { VideoService } from './video.service';

// 공통 서비스
import { ErrorHandlerService } from '@/common/services/error-handler';
import { PathResolverService } from '@/common/services/path-resolver';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';
import { ResourceProcessingOrchestrator } from '@/common/services/resource-processing-orchestrator.service';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';

// Tier 전략
import { BufferingTierStrategy } from '@/common/strategies/buffering-tier.strategy';
import { RedirectTierStrategy } from '@/common/strategies/redirect-tier.strategy';
import { StreamingIgnoreTransformTierStrategy } from '@/common/strategies/streaming-ignore-transform-tier.strategy';
import { StreamingTierStrategy } from '@/common/strategies/streaming-tier.strategy';
import { StreamingTransformTierStrategy } from '@/common/strategies/streaming-transform-tier.strategy';

import { ResourceResponseBuilder } from '@/common/responses/resource-response.builder';

/**
 * Video Module
 * 비디오 파일 처리 모듈
 */
@Module({
  imports: [],
  controllers: [VideoController],
  providers: [
    // 비디오 처리
    VideoService,

    // 인프라
    ConfigService,
    S3Service,

    // 공통 서비스
    PathResolverService,
    ErrorHandlerService,
    PerformanceMonitorService,
    ResourceStreamingService,
    ResourceProcessingOrchestrator,

    // Tier 전략
    RedirectTierStrategy,
    StreamingTierStrategy,
    StreamingTransformTierStrategy,
    StreamingIgnoreTransformTierStrategy,
    BufferingTierStrategy,

    // Transform 관련 서비스
    VideoTransformParser,
    ResourceResponseBuilder,
  ],
  exports: [VideoService, ResourceResponseBuilder],
})
export class VideoModule {}

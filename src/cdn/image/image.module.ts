import { CloudfrontService } from '@/infrastructure/aws/cloudfront.service';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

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

// Image 전용 서비스
import { ResourceResponseBuilder } from '@/common/responses/resource-response.builder';
import { ImageController } from './image.controller';
import { ImageService } from './image.service';
import { TransformParser } from './libs/parsers/transform-parser';
import { UrlParser } from './libs/parsers/url-parser';
import { TransformValidator } from './libs/validators/transform-validator';

@Module({
  imports: [],
  controllers: [ImageController],
  providers: [
    // 이미지 처리
    ImageService,

    // 인프라
    ConfigService,
    S3Service,
    CloudfrontService,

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
    TransformParser,
    UrlParser,
    TransformValidator,
    ResourceResponseBuilder,
  ],
  exports: [
    ImageService,
    TransformParser,
    TransformValidator,
    ResourceResponseBuilder,
  ],
})
export class ImageModule {}

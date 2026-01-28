import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { SpreadsheetController } from './spreadsheet.controller';
import { SpreadsheetService } from './spreadsheet.service';
import { SpreadsheetTransformParser } from './libs/parsers/spreadsheet-transform-parser';

// 공통 서비스
import { PathResolverService } from '@/common/services/path-resolver';
import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';
import { ResourceResponseBuilder } from '@/common/responses/resource-response.builder';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';
import { ResourceProcessingOrchestrator } from '@/common/services/resource-processing-orchestrator.service';

// Tier 전략
import { RedirectTierStrategy } from '@/common/strategies/redirect-tier.strategy';
import { StreamingTierStrategy } from '@/common/strategies/streaming-tier.strategy';
import { StreamingTransformTierStrategy } from '@/common/strategies/streaming-transform-tier.strategy';
import { StreamingIgnoreTransformTierStrategy } from '@/common/strategies/streaming-ignore-transform-tier.strategy';
import { BufferingTierStrategy } from '@/common/strategies/buffering-tier.strategy';

@Module({
  imports: [],
  controllers: [SpreadsheetController],
  providers: [
    // 스프레드시트 처리
    SpreadsheetService,

    // 인프라
    ConfigService,
    S3Service,

    // 공통 서비스
    PathResolverService,
    ErrorHandlerService,
    PerformanceMonitorService,
    ResourceResponseBuilder,
    ResourceStreamingService,
    ResourceProcessingOrchestrator,

    // Tier 전략
    RedirectTierStrategy,
    StreamingTierStrategy,
    StreamingTransformTierStrategy,
    StreamingIgnoreTransformTierStrategy,
    BufferingTierStrategy,

    // Transform 관련 서비스
    SpreadsheetTransformParser,
  ],
  exports: [SpreadsheetService],
})
export class SpreadsheetModule {}

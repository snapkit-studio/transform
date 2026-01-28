import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { ModelController } from './model.controller';
import { ModelService } from './model.service';
import { ModelTransformParser } from './libs/parsers/model-transform-parser';

// 공통 서비스
import { PathResolverService } from '@/common/services/path-resolver';
import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';

@Module({
  imports: [],
  controllers: [ModelController],
  providers: [
    // 3D 모델 처리
    ModelService,

    // 인프라
    ConfigService,
    S3Service,

    // 공통 서비스
    PathResolverService,
    ErrorHandlerService,
    PerformanceMonitorService,

    // Transform 관련 서비스
    ModelTransformParser,
  ],
  exports: [ModelService],
})
export class ModelModule {}

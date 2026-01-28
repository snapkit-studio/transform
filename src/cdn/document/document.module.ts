import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { DocumentController } from './document.controller';
import { DocumentService } from './document.service';
import { DocumentTransformParser } from './libs/parsers/document-transform-parser';

// 공통 서비스
import { PathResolverService } from '@/common/services/path-resolver';
import { ErrorHandlerService } from '@/common/services/error-handler';
import { PerformanceMonitorService } from '@/common/services/performance-monitor';

@Module({
  imports: [],
  controllers: [DocumentController],
  providers: [
    // 문서 처리
    DocumentService,

    // 인프라
    ConfigService,
    S3Service,

    // 공통 서비스
    PathResolverService,
    ErrorHandlerService,
    PerformanceMonitorService,

    // Transform 관련 서비스
    DocumentTransformParser,
  ],
  exports: [DocumentService],
})
export class DocumentModule {}

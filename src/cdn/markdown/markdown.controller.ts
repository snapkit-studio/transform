import { ResourceType } from '@/config/resource-limits.config';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { BaseCdnController } from '../base/base-cdn.controller';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { MarkdownService } from './markdown.service';
import {
  MarkdownTransformQuery,
  MarkdownTransformParams,
  hasMarkdownTransform,
} from './types/markdown-transform.types';

/**
 * Markdown Controller
 * 마크다운 파일 처리 엔드포인트
 *
 * 변환 옵션:
 * - HTML 변환: ?format=html
 * - 메타데이터 추출: ?format=json
 * - HTML 정제: ?sanitize
 * - 테마 적용: ?theme=github
 *
 * 파일 크기 제한: 20MB
 */
@Controller('cdn/v1/:storageType/markdown')
export class MarkdownController extends BaseCdnController<
  MarkdownTransformQuery,
  MarkdownTransformParams,
  MarkdownService
> {
  private readonly logger = new Logger(MarkdownController.name);

  protected getResourceType(): string {
    return 'markdown';
  }

  protected getResourceTypeEnum(): string {
    return ResourceType.MARKDOWN;
  }

  protected hasTransform(params: MarkdownTransformParams): boolean {
    return hasMarkdownTransform(params);
  }

  @Get('*')
  @ApiOperation({ summary: '마크다운 파일 처리' })
  @ApiResponse({ status: 200, description: '마크다운 파일 반환' })
  @ApiQuery({
    name: 'format',
    required: false,
    description: '출력 포맷 (html, json, auto)',
  })
  @ApiQuery({
    name: 'sanitize',
    required: false,
    description: 'HTML 정제 (XSS 방지)',
  })
  @ApiQuery({
    name: 'extractMeta',
    required: false,
    description: 'Front-matter 메타데이터 추출',
  })
  @ApiQuery({
    name: 'theme',
    required: false,
    description: 'CSS 테마 (github, default, dark)',
  })
  async processMarkdown(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query() query: MarkdownTransformQuery,
    @Res() res: FastifyReply,
  ) {
    return this.processResource(request, cdnParams, query, res);
  }
}

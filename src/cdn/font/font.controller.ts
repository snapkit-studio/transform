import { ResourceType } from '@/config/resource-limits.config';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { BaseCdnController } from '../base/base-cdn.controller';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { FontService } from './font.service';
import {
  FontTransformQuery,
  FontTransformParams,
  hasFontTransform,
} from './types/font-transform.types';

/**
 * Font Controller
 * 폰트 파일 처리 엔드포인트
 *
 * - WOFF2 변환: ?toWoff2=true
 * - 서브셋팅: ?subset=ABC
 * - 유니코드 범위: ?unicodeRange=U+0041-005A
 * - 포맷 변환: ?format=woff2
 */
@Controller('cdn/v1/:storageType/font')
export class FontController extends BaseCdnController<
  FontTransformQuery,
  FontTransformParams,
  FontService
> {
  private readonly logger = new Logger(FontController.name);

  protected getResourceType(): string {
    return 'font';
  }

  protected getResourceTypeEnum(): string {
    return ResourceType.FONT;
  }

  protected hasTransform(params: FontTransformParams): boolean {
    return hasFontTransform(params);
  }

  @Get('*')
  @ApiOperation({ summary: '폰트 파일 처리' })
  @ApiResponse({ status: 200, description: '폰트 파일 반환' })
  @ApiQuery({
    name: 'toWoff2',
    required: false,
    description: 'WOFF2로 변환',
  })
  @ApiQuery({
    name: 'subset',
    required: false,
    description: '서브셋팅할 텍스트',
  })
  @ApiQuery({
    name: 'unicodeRange',
    required: false,
    description: '유니코드 범위 (예: U+0041-005A)',
  })
  @ApiQuery({
    name: 'format',
    required: false,
    description: '포맷 (woff, woff2, ttf, otf)',
  })
  async processFont(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query() query: FontTransformQuery,
    @Res() res: FastifyReply,
  ) {
    return this.processResource(request, cdnParams, query, res);
  }
}

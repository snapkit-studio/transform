import { ResourceType } from '@/config/resource-limits.config';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { BaseCdnController } from '../base/base-cdn.controller';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { IconService } from './icon.service';
import {
  IconTransformQuery,
  IconTransformParams,
  hasIconTransform,
} from './types/icon-transform.types';

/**
 * Icon Controller
 * 아이콘 파일 처리 엔드포인트
 *
 * - SVG 최적화: ?optimize
 * - 색상 변경: ?color=primary
 * - 크기 조정: ?size=24
 * - ViewBox 조정: ?viewBox=0-0-24-24
 * - 래스터 변환: ?format=png&size=512&dpr=2
 */
@Controller('cdn/v1/:storageType/icon')
export class IconController extends BaseCdnController<
  IconTransformQuery,
  IconTransformParams,
  IconService
> {
  private readonly logger = new Logger(IconController.name);

  protected getResourceType(): string {
    return 'icon';
  }

  protected getResourceTypeEnum(): string {
    return ResourceType.ICON;
  }

  protected hasTransform(params: IconTransformParams): boolean {
    return hasIconTransform(params);
  }

  @Get('*')
  @ApiOperation({ summary: '아이콘 파일 처리' })
  @ApiResponse({ status: 200, description: '아이콘 파일 반환' })
  @ApiQuery({
    name: 'size',
    required: false,
    description: '통일된 크기 (픽셀, 1-2048)',
  })
  @ApiQuery({
    name: 'width',
    required: false,
    description: '너비 (픽셀, 1-2048)',
  })
  @ApiQuery({
    name: 'height',
    required: false,
    description: '높이 (픽셀, 1-2048)',
  })
  @ApiQuery({
    name: 'dpr',
    required: false,
    description: 'Device Pixel Ratio (1.0-4.0)',
  })
  @ApiQuery({
    name: 'color',
    required: false,
    description: '색상 변경 (hex, rgb, 키워드)',
  })
  @ApiQuery({
    name: 'fill',
    required: false,
    description: '채우기 색상 (hex, rgb, 키워드, none)',
  })
  @ApiQuery({
    name: 'stroke',
    required: false,
    description: '선 색상 (hex, rgb, 키워드)',
  })
  @ApiQuery({
    name: 'strokeWidth',
    required: false,
    description: '선 굵기 (0.1-10)',
  })
  @ApiQuery({
    name: 'viewBox',
    required: false,
    description: 'ViewBox 설정 (예: 0-0-24-24)',
  })
  @ApiQuery({
    name: 'format',
    required: false,
    description: '출력 포맷 (svg, png, webp, avif, datauri)',
  })
  @ApiQuery({
    name: 'quality',
    required: false,
    description: '품질 (1-100, 래스터 변환 시)',
  })
  @ApiQuery({
    name: 'optimize',
    required: false,
    description: 'SVGO 최적화 활성화',
  })
  @ApiQuery({
    name: 'minify',
    required: false,
    description: 'SVG 코드 압축',
  })
  @ApiQuery({
    name: 'removeMetadata',
    required: false,
    description: '메타데이터 제거',
  })
  async processIcon(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query() query: IconTransformQuery,
    @Res() res: FastifyReply,
  ) {
    const { filePath } = cdnParams;

    if (!filePath) {
      res.status(400).send('Invalid request: missing filePath');
      return;
    }

    return this.processResource(request, cdnParams, query, res);
  }
}

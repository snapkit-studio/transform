import { ResourceType } from '@/config/resource-limits.config';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { BaseCdnController } from '../base/base-cdn.controller';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { SpreadsheetService } from './spreadsheet.service';
import {
  SpreadsheetTransformQuery,
  SpreadsheetTransformParams,
  hasSpreadsheetTransform,
} from './types/spreadsheet-transform.types';

/**
 * Spreadsheet Controller
 * 스프레드시트 파일 처리 엔드포인트
 *
 * 지원 기능:
 * - CSV/Excel → JSON 변환
 * - 헤더 추출: ?headersOnly
 * - 시트 선택: ?sheet=0 또는 ?sheet=Sheet1
 * - 셀 범위: ?range=A1:D10
 * - 페이지네이션: ?page=1&limit=100
 * - 특정 컬럼: ?columns=A,C,E
 * - 타입 변환: ?autoType
 * - 빈 행 제거: ?skipEmptyRows
 *
 * 파일 크기 제한: 20MB
 */
@Controller('cdn/v1/:storageType/spreadsheet')
export class SpreadsheetController extends BaseCdnController<
  SpreadsheetTransformQuery,
  SpreadsheetTransformParams,
  SpreadsheetService
> {
  private readonly logger = new Logger(SpreadsheetController.name);

  protected getResourceType(): string {
    return 'spreadsheet';
  }

  protected getResourceTypeEnum(): string {
    return ResourceType.SPREADSHEET;
  }

  protected hasTransform(params: SpreadsheetTransformParams): boolean {
    return hasSpreadsheetTransform(params);
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  protected async prepareAdditionalContext(
    _request: FastifyRequest,
    cdnParams: CdnParams,
    _query: SpreadsheetTransformQuery,
  ): Promise<Record<string, any>> {
    const { filePath } = cdnParams;
    const fileExtension = filePath.split('.').pop()?.toLowerCase() || 'csv';
    return { fileExtension };
  }

  @Get('*')
  @ApiOperation({ summary: '스프레드시트 파일 처리' })
  @ApiResponse({ status: 200, description: '스프레드시트 파일 또는 JSON 반환' })
  @ApiQuery({
    name: 'format',
    required: false,
    description: '출력 포맷 (json, csv, xlsx, auto)',
  })
  @ApiQuery({
    name: 'sheet',
    required: false,
    description: '시트 이름 또는 인덱스 (0부터 시작)',
  })
  @ApiQuery({
    name: 'range',
    required: false,
    description: '셀 범위 (예: A1:D10)',
  })
  @ApiQuery({
    name: 'headersOnly',
    required: false,
    description: '헤더만 추출',
  })
  @ApiQuery({
    name: 'headerRow',
    required: false,
    description: '헤더 행 번호 (기본값: 1)',
  })
  @ApiQuery({
    name: 'columns',
    required: false,
    description: '특정 컬럼만 선택 (예: A,C,E)',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: '페이지 번호 (1부터 시작)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: '페이지당 행 개수 (기본값: 100)',
  })
  @ApiQuery({
    name: 'autoType',
    required: false,
    description: '데이터 타입 자동 추론',
  })
  @ApiQuery({
    name: 'skipEmptyRows',
    required: false,
    description: '빈 행 자동 제거',
  })
  async processSpreadsheet(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query() query: SpreadsheetTransformQuery,
    @Res() res: FastifyReply,
  ) {
    return this.processResource(request, cdnParams, query, res);
  }
}

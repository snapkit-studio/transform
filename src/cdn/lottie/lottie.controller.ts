import { ResourceType } from '@/config/resource-limits.config';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { BaseCdnController } from '../base/base-cdn.controller';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { LottieService } from './lottie.service';
import {
  LottieTransformQuery,
  hasLottieTransform,
} from './types/lottie-transform.types';

/**
 * Lottie Controller
 * Lottie 애니메이션 JSON 파일 처리 엔드포인트
 *
 * Transform 파라미터:
 * - width/w: 애니메이션 너비 (px)
 * - height/h: 애니메이션 높이 (px)
 * - speed: 재생 속도 (0.5 ~ 2.0)
 * - loop: 반복 재생 활성화
 * - autoplay: 자동 재생 활성화
 * - start: 시작 프레임
 * - end: 종료 프레임
 * - background: 배경색 (16진수, 예: FF0000)
 * - quality: 품질 (1-100, 렌더링 시 사용)
 *
 * 파일 크기 제한: 20MB
 *
 * @example
 * GET /cdn/v1/lottie/org1/proj1/animation.lottie?transform=w:800,h:600,speed:1.5,loop,background:FF0000
 */
@Controller('cdn/v1/:storageType/lottie')
export class LottieController extends BaseCdnController<
  LottieTransformQuery,
  LottieTransformQuery,
  LottieService
> {
  private readonly logger = new Logger(LottieController.name);

  protected getResourceType(): string {
    return 'lottie';
  }

  protected getResourceTypeEnum(): string {
    return ResourceType.LOTTIE;
  }

  protected hasTransform(params: LottieTransformQuery): boolean {
    return hasLottieTransform(params);
  }

  @Get('*')
  @ApiOperation({ summary: 'Lottie 애니메이션 JSON 파일 처리' })
  @ApiResponse({ status: 200, description: 'Lottie JSON 파일 반환' })
  @ApiQuery({
    name: 'transform',
    required: false,
    description: 'Transform 파라미터 (콤마 구분)',
    example: 'w:800,h:600,speed:1.5,loop,background:FF0000',
  })
  @ApiQuery({
    name: 'w',
    required: false,
    description: '애니메이션 너비 (픽셀)',
  })
  @ApiQuery({
    name: 'width',
    required: false,
    description: '애니메이션 너비 (픽셀)',
  })
  @ApiQuery({
    name: 'h',
    required: false,
    description: '애니메이션 높이 (픽셀)',
  })
  @ApiQuery({
    name: 'height',
    required: false,
    description: '애니메이션 높이 (픽셀)',
  })
  @ApiQuery({
    name: 'speed',
    required: false,
    description: '재생 속도 (0.5 ~ 2.0)',
  })
  @ApiQuery({ name: 'loop', required: false, description: '반복 재생' })
  @ApiQuery({ name: 'autoplay', required: false, description: '자동 재생' })
  @ApiQuery({ name: 'start', required: false, description: '시작 프레임' })
  @ApiQuery({ name: 'end', required: false, description: '종료 프레임' })
  @ApiQuery({
    name: 'background',
    required: false,
    description: '배경색 (16진수, 예: FF0000)',
  })
  @ApiQuery({
    name: 'quality',
    required: false,
    description: '품질 (1-100, 렌더링 시 사용)',
  })
  @ApiQuery({
    name: 'thumbnail',
    required: false,
    description: 'PNG 썸네일 생성 (boolean 또는 프레임 번호)',
    example: 'thumbnail 또는 thumbnail:10',
  })
  async processLottie(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query() query: LottieTransformQuery,
    @Res() res: FastifyReply,
  ) {
    return this.processResource(request, cdnParams, query, res);
  }
}

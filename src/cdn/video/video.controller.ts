import { ResourceType } from '@/config/resource-limits.config';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { BaseCdnController } from '../base/base-cdn.controller';
import { CdnParams } from '../decorators/cdn-params.decorator';
import {
  VideoTransformQuery,
  VideoTransformParams,
  hasVideoTransform,
} from './types/video-transform.types';
import { VideoService } from './video.service';

/**
 * Video Controller
 * 비디오 파일 처리 엔드포인트
 *
 * - 해상도 변환: ?resolution=720p
 * - 포맷 변환: ?format=webm
 * - 썸네일 생성: ?thumbnail=5
 * - 품질 조절: ?quality=28
 * - 비트레이트: ?bitrate=1000k
 */
@Controller('cdn/v1/:storageType/video')
export class VideoController extends BaseCdnController<
  VideoTransformQuery,
  VideoTransformParams,
  VideoService
> {
  private readonly logger = new Logger(VideoController.name);

  protected getResourceType(): string {
    return 'video';
  }

  protected getResourceTypeEnum(): string {
    return ResourceType.VIDEO;
  }

  protected hasTransform(params: VideoTransformParams): boolean {
    return hasVideoTransform(params);
  }

  @Get('*')
  @ApiOperation({ summary: '비디오 파일 처리' })
  @ApiResponse({
    status: 200,
    description: '비디오 파일 반환',
  })
  @ApiQuery({
    name: 'resolution',
    required: false,
    description: '해상도 (1080p, 720p, 480p, 360p)',
  })
  @ApiQuery({
    name: 'format',
    required: false,
    description: '포맷 (mp4, webm, avi)',
  })
  @ApiQuery({
    name: 'thumbnail',
    required: false,
    description: '썸네일 생성 시간(초)',
  })
  @ApiQuery({
    name: 'quality',
    required: false,
    description: '품질 (1-51, 낮을수록 고품질)',
  })
  @ApiQuery({
    name: 'bitrate',
    required: false,
    description: '비트레이트 (예: 1000k)',
  })
  async processVideo(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query() query: VideoTransformQuery,
    @Res() res: FastifyReply,
  ) {
    return this.processResource(request, cdnParams, query, res);
  }
}

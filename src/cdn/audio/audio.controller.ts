import { ResourceType } from '@/config/resource-limits.config';
import { Controller, Get, Logger, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FastifyReply, FastifyRequest } from 'fastify';
import { BaseCdnController } from '../base/base-cdn.controller';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { AudioService } from './audio.service';
import {
  AudioTransformQuery,
  AudioTransformParams,
  hasAudioTransform,
} from './types/audio-transform.types';

/**
 * Audio Controller
 * 오디오 파일 처리 엔드포인트
 *
 * - 포맷 변환: ?format=mp3
 * - 비트레이트: ?bitrate=192k
 * - 샘플레이트: ?sampleRate=48000
 * - 채널: ?channels=2
 * - 품질: ?quality=4
 */
@Controller('cdn/v1/:storageType/audio')
export class AudioController extends BaseCdnController<
  AudioTransformQuery,
  AudioTransformParams,
  AudioService
> {
  private readonly logger = new Logger(AudioController.name);

  protected getResourceType(): string {
    return 'audio';
  }

  protected getResourceTypeEnum(): string {
    return ResourceType.AUDIO;
  }

  protected hasTransform(params: AudioTransformParams): boolean {
    return hasAudioTransform(params);
  }

  @Get('*')
  @ApiOperation({ summary: '오디오 파일 처리' })
  @ApiResponse({ status: 200, description: '오디오 파일 반환' })
  @ApiQuery({
    name: 'format',
    required: false,
    description: '포맷 (mp3, wav, ogg, aac)',
  })
  @ApiQuery({
    name: 'bitrate',
    required: false,
    description: '비트레이트 (예: 128k, 192k)',
  })
  @ApiQuery({
    name: 'sampleRate',
    required: false,
    description: '샘플레이트 (예: 44100, 48000)',
  })
  @ApiQuery({
    name: 'channels',
    required: false,
    description: '채널 (1: 모노, 2: 스테레오)',
  })
  @ApiQuery({
    name: 'quality',
    required: false,
    description: '품질 (0-9, 낮을수록 고품질)',
  })
  async processAudio(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query() query: AudioTransformQuery,
    @Res() res: FastifyReply,
  ) {
    return this.processResource(request, cdnParams, query, res);
  }
}

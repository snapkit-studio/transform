import { ResourceResponseBuilder } from '@/common/responses/resource-response.builder';
import { ResourceType } from '@/common/types/cdn.types';
import {
  getOriginalReturnReason,
  isTransformableInCurrentEnv,
} from '@/common/utils/environment.util';
import { ImageTransformQuery } from '@/libs/types/image-transform.types';
import { LoggerService } from '@/logger/logger.service';
import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import { AudioService } from '../audio/audio.service';
import { AudioTransformQuery } from '../audio/types/audio-transform.types';
import { CdnParams } from '../decorators/cdn-params.decorator';
import { DocumentService } from '../document/document.service';
import { DocumentTransformQuery } from '../document/types/document-transform.types';
import { FontService } from '../font/font.service';
import { FontTransformQuery } from '../font/types/font-transform.types';
import { IconService } from '../icon/icon.service';
import { IconTransformQuery } from '../icon/types/icon-transform.types';
import { ImageService } from '../image/image.service';
import { TransformParser } from '../image/libs/parsers/transform-parser';
import { TransformValidator } from '../image/libs/validators/transform-validator';
import { LottieService } from '../lottie/lottie.service';
import { LottieTransformQuery } from '../lottie/types/lottie-transform.types';
import { MarkdownService } from '../markdown/markdown.service';
import { MarkdownTransformQuery } from '../markdown/types/markdown-transform.types';
import { SpreadsheetService } from '../spreadsheet/spreadsheet.service';
import { SpreadsheetTransformQuery } from '../spreadsheet/types/spreadsheet-transform.types';
import { VideoTransformQuery } from '../video/types/video-transform.types';
import { VideoService } from '../video/video.service';
import { UnknownService } from './unknown.service';

/**
 * Unknown Resource Type Controller
 *
 * `_unknown_` 마커를 가진 요청을 처리합니다.
 * UnknownService를 통해 S3 파일을 분석하여 실제 resourceType을 결정하고,
 * 해당 타입에 맞는 서비스를 호출합니다.
 *
 * 처리 흐름:
 * 1. main.ts rewriteUrl: /_unknown_/ 마커 주입
 * 2. 이 컨트롤러 진입
 * 3. UnknownService: S3 분석 → resourceType 결정
 * 4. 이 컨트롤러: resourceType에 따라 적절한 서비스 호출
 * 5. 해당 서비스: 실제 리소스 처리 및 응답
 */
@Controller('cdn/v1/:storageType/_unknown_')
export class UnknownController {
  /**
   * 문자열 resourceType을 ResourceType enum으로 매핑
   */
  private static readonly RESOURCE_TYPE_MAP: Record<string, ResourceType> = {
    image: ResourceType.IMAGE,
    video: ResourceType.VIDEO,
    audio: ResourceType.AUDIO,
    document: ResourceType.DOCUMENT,
    font: ResourceType.FONT,
    lottie: ResourceType.LOTTIE,
    spreadsheet: ResourceType.SPREADSHEET,
    model: ResourceType.MODEL,
  };

  constructor(
    private readonly logger: LoggerService,
    private readonly unknownService: UnknownService,
    // 리소스 타입별 서비스
    private readonly imageService: ImageService,
    private readonly videoService: VideoService,
    private readonly audioService: AudioService,
    private readonly documentService: DocumentService,
    private readonly fontService: FontService,
    private readonly iconService: IconService,
    private readonly lottieService: LottieService,
    private readonly markdownService: MarkdownService,
    private readonly spreadsheetService: SpreadsheetService,
    // 이미지 변환 관련 유틸리티
    private readonly parser: TransformParser,
    private readonly validator: TransformValidator,
    private readonly responseBuilder: ResourceResponseBuilder,
  ) {}

  /**
   * _unknown_ 요청을 처리하고 실제 리소스 타입에 따라 서비스 호출
   */
  @Get('*')
  async handleUnknownResource(
    @Req() request: FastifyRequest,
    @CdnParams() cdnParams: CdnParams,
    @Query()
    query: ImageTransformQuery &
      VideoTransformQuery &
      AudioTransformQuery &
      DocumentTransformQuery &
      FontTransformQuery &
      IconTransformQuery &
      LottieTransformQuery &
      MarkdownTransformQuery &
      SpreadsheetTransformQuery,
    @Res() res: FastifyReply,
  ) {
    // @CdnParams decorator에서 storageType과 filePath 추출
    const { storageType, filePath } = cdnParams;

    if (!storageType || !filePath) {
      this.logger.error('❌ 비정상 URL 구조', {
        url: request.url,
        storageType,
        filePath,
      });
      res.status(400).send('Bad Request: Invalid URL structure');
      return;
    }

    this.logger.log('🔄 UnknownController: _unknown_ 요청 처리 시작', {
      storageType,
      filePath,
      url: request.url,
      query,
    });

    try {
      /**
       * ⚠️ 중요: S3 파일 다운로드는 여기서 1회만 발생
       *
       * UnknownService.getResourceWithType()는:
       * 1. S3에서 파일을 다운로드 (1회)
       * 2. Content-Type을 3단계 전략으로 결정
       * 3. resourceType, buffer, contentType을 모두 반환
       *
       * 이후 해당 resourceType의 서비스는 이미 다운로드된 buffer를 재사용하므로
       * 중복 다운로드가 발생하지 않습니다.
       */
      const { resourceType, buffer, contentType } =
        await this.unknownService.getResourceWithType(storageType, filePath);

      this.logger.log('✅ resourceType 결정 완료', {
        resourceType,
        contentType,
        bufferSize: buffer.length,
      });

      // 환경별 변환 가능 여부 체크
      // resourceType은 문자열('image', 'video' 등)이므로 ResourceType enum으로 매핑
      const resourceTypeEnum =
        UnknownController.RESOURCE_TYPE_MAP[resourceType];

      if (resourceTypeEnum && !isTransformableInCurrentEnv(resourceTypeEnum)) {
        this.logger.log('프로덕션 환경: 비이미지 타입 원본 반환', {
          context: 'UnknownController',
          resourceType,
          filePath,
          reason: getOriginalReturnReason(),
        });

        res.type(contentType);
        res.header('X-Transform-Original', 'true');
        res.header('X-Transform-Reason', getOriginalReturnReason());
        res.header('Cache-Control', 'public, max-age=31536000, immutable');
        res.send(buffer);
        return;
      }

      // resourceType에 따라 변환 처리
      switch (resourceType) {
        case 'image':
          await this.handleImageTransform(
            request,
            res,
            buffer,
            contentType,
            query,
            filePath,
          );
          break;

        case 'video':
          await this.handleVideoTransform(
            res,
            buffer,
            contentType,
            query,
            filePath,
          );
          break;

        case 'audio':
          await this.handleAudioTransform(
            res,
            buffer,
            contentType,
            query,
            filePath,
          );
          break;

        case 'document':
          await this.handleDocumentTransform(
            res,
            buffer,
            contentType,
            query,
            filePath,
          );
          break;

        case 'font':
          await this.handleFontTransform(
            res,
            buffer,
            contentType,
            query,
            filePath,
          );
          break;

        case 'icon':
          await this.handleIconTransform(
            res,
            buffer,
            contentType,
            query,
            filePath,
          );
          break;

        case 'lottie':
          this.handleLottieTransform(res, buffer, contentType, query, filePath);
          break;

        case 'markdown':
          await this.handleMarkdownTransform(
            res,
            buffer,
            contentType,
            query,
            filePath,
          );
          break;

        case 'spreadsheet':
          this.handleSpreadsheetTransform(
            res,
            buffer,
            contentType,
            query,
            filePath,
          );
          break;

        default:
          this.logger.log(`✅ ${resourceType} 감지 완료, 원본 반환`, {
            storageType,
            filePath,
            contentType,
          });

          // 지원하지 않는 리소스 타입은 원본 반환
          res.type(contentType);
          res.send(buffer);
      }
    } catch (error) {
      this.logger.error('❌ 리소스 처리 실패', {
        storageType,
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(500).send('Internal Server Error');
    }
  }

  /**
   * 이미지 변환 처리
   */
  private async handleImageTransform(
    request: FastifyRequest,
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: ImageTransformQuery,
    filePath: string,
  ): Promise<void> {
    this.logger.log('🖼️  이미지 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      // 1. 변환 파라미터 파싱
      const transformParams = this.parser.parse(query);

      // 2. 파라미터 검증
      this.validator.validate(transformParams);

      /**
       * 3. 이미지 변환 처리
       *
       * ⚠️ 중요: 이미 다운로드된 buffer를 전달하여 재사용
       * ImageService는 S3를 다시 조회하지 않고 전달된 buffer로 변환 처리
       */
      const result = await this.imageService.transformImage(
        request,
        { buffer, contentType },
        transformParams,
      );

      // 4. 응답 전송
      this.responseBuilder.send(res, result, filePath);
    } catch (error) {
      this.logger.error('❌ 이미지 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      // 변환 실패 시 원본 이미지 반환 (fallback)
      res.type(contentType);
      res.send(buffer);
    }
  }

  /**
   * 비디오 변환 처리
   */
  private async handleVideoTransform(
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: VideoTransformQuery,
    filePath: string,
  ): Promise<void> {
    this.logger.log('🎬 비디오 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      const result = await this.videoService.transformVideo(
        buffer,
        query as any,
      );

      this.logger.log('✅ 비디오 변환 완료', {
        filePath,
        outputContentType: result.contentType,
      });

      res.type(result.contentType);
      res.send(result.buffer);
    } catch (error) {
      this.logger.error('❌ 비디오 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      res.type(contentType);
      res.send(buffer);
    }
  }

  /**
   * 오디오 변환 처리
   */
  private async handleAudioTransform(
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: AudioTransformQuery,
    filePath: string,
  ): Promise<void> {
    this.logger.log('🎵 오디오 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      const result = await this.audioService.transformAudio(
        buffer,
        query as any,
      );

      this.logger.log('✅ 오디오 변환 완료', {
        filePath,
        outputContentType: result.contentType,
      });

      res.type(result.contentType);
      res.send(result.buffer);
    } catch (error) {
      this.logger.error('❌ 오디오 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      res.type(contentType);
      res.send(buffer);
    }
  }

  /**
   * 문서 변환 처리
   */
  private async handleDocumentTransform(
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: DocumentTransformQuery,
    filePath: string,
  ): Promise<void> {
    this.logger.log('📄 문서 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      const result = await this.documentService.transformDocument(
        buffer,
        query as any,
      );

      this.logger.log('✅ 문서 변환 완료', {
        filePath,
        outputContentType: result.contentType,
      });

      res.type(result.contentType);
      res.send(result.buffer);
    } catch (error) {
      this.logger.error('❌ 문서 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      res.type(contentType);
      res.send(buffer);
    }
  }

  /**
   * 폰트 변환 처리
   */
  private async handleFontTransform(
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: FontTransformQuery,
    filePath: string,
  ): Promise<void> {
    this.logger.log('🔤 폰트 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      const result = await this.fontService.transformFont(buffer, query as any);

      this.logger.log('✅ 폰트 변환 완료', {
        filePath,
        outputContentType: result.contentType,
      });

      res.type(result.contentType);
      res.send(result.buffer);
    } catch (error) {
      this.logger.error('❌ 폰트 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      res.type(contentType);
      res.send(buffer);
    }
  }

  /**
   * 아이콘 변환 처리
   */
  private async handleIconTransform(
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: IconTransformQuery,
    filePath: string,
  ): Promise<void> {
    this.logger.log('🎨 아이콘 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      const result = await this.iconService.transformIcon(buffer, query as any);

      this.logger.log('✅ 아이콘 변환 완료', {
        filePath,
        outputContentType: result.contentType,
      });

      res.type(result.contentType);
      res.send(result.buffer);
    } catch (error) {
      this.logger.error('❌ 아이콘 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      res.type(contentType);
      res.send(buffer);
    }
  }

  /**
   * Lottie 변환 처리
   */
  private handleLottieTransform(
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: LottieTransformQuery,
    filePath: string,
  ): void {
    this.logger.log('✨ Lottie 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      const result = this.lottieService.transformLottie(buffer, query);

      this.logger.log('✅ Lottie 변환 완료', {
        filePath,
        outputContentType: result.contentType,
      });

      res.type(result.contentType);
      res.send(result.buffer);
    } catch (error) {
      this.logger.error('❌ Lottie 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      res.type(contentType);
      res.send(buffer);
    }
  }

  /**
   * 마크다운 변환 처리
   */
  private async handleMarkdownTransform(
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: MarkdownTransformQuery,
    filePath: string,
  ): Promise<void> {
    this.logger.log('📝 마크다운 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      const result = await this.markdownService.transformMarkdown(
        buffer,
        query as any,
      );

      this.logger.log('✅ 마크다운 변환 완료', {
        filePath,
        outputContentType: result.contentType,
      });

      res.type(result.contentType);
      res.send(result.buffer);
    } catch (error) {
      this.logger.error('❌ 마크다운 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      res.type(contentType);
      res.send(buffer);
    }
  }

  /**
   * 스프레드시트 변환 처리
   */
  private handleSpreadsheetTransform(
    res: FastifyReply,
    buffer: Buffer,
    contentType: string,
    query: SpreadsheetTransformQuery,
    filePath: string,
  ): void {
    this.logger.log('📊 스프레드시트 변환 처리 시작', {
      filePath,
      query,
    });

    try {
      // 파일 확장자 추출
      const fileExtension = filePath.split('.').pop()?.toLowerCase() || 'csv';

      const result = this.spreadsheetService.transformSpreadsheet(
        buffer,
        query as any,
        fileExtension,
      );

      this.logger.log('✅ 스프레드시트 변환 완료', {
        filePath,
        outputContentType: result.contentType,
      });

      res.type(result.contentType);
      res.send(result.buffer);
    } catch (error) {
      this.logger.error('❌ 스프레드시트 변환 실패, 원본 반환', {
        filePath,
        error: error instanceof Error ? error.message : String(error),
      });

      res.type(contentType);
      res.send(buffer);
    }
  }
}

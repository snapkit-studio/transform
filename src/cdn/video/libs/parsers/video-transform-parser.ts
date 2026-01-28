import {
  VideoTransformParams,
  VideoTransformQuery,
} from '../../types/video-transform.types';
import { BaseTransformParser } from '@/common/transform';
import type { ITransformParser } from '@/common/interfaces/transform-parser.interface';

/**
 * 비디오 변환 쿼리 파라미터 파서 (Shallow Features)
 *
 * BaseTransformParser를 상속하여 비디오 전용 파라미터 파싱 로직 구현
 *
 * v2.0 변경사항:
 * - 3가지 파라미터만 지원: format, thumbnail, preview
 *
 * 예: "format:mp4,thumbnail:true,preview:3"
 */
export class VideoTransformParser
  extends BaseTransformParser<VideoTransformQuery, VideoTransformParams>
  implements ITransformParser<VideoTransformQuery, VideoTransformParams>
{
  /**
   * Boolean 옵션 파싱 (thumbnail, preview)
   * 콜론이 없는 단독 키워드 옵션 처리
   */
  protected parseBooleanOption(
    key: string,
    params: VideoTransformParams,
  ): void {
    if (key === 'thumbnail') params.thumbnail = true;
    if (key === 'preview') params.preview = true;
  }

  /**
   * 키:값 형식의 옵션 파싱
   * 비디오 전용 파라미터 매핑 (Shallow Features + GIF + 기본 변환)
   */
  protected parseKeyValueOption(
    key: string,
    value: string,
    params: VideoTransformParams,
  ): void {
    switch (key) {
      case 'format':
        this.parseFormat(value, params);
        break;

      case 'thumbnail':
        this.parseThumbnail(value, params);
        break;

      case 'preview':
        this.parsePreview(value, params);
        break;

      case 'start':
        this.parseStart(value, params);
        break;

      case 'end':
        this.parseEnd(value, params);
        break;

      case 'fps':
        this.parseFps(value, params);
        break;

      case 'gifQuality':
        this.parseGifQuality(value, params);
        break;

      // ===== 기본 변환 (Phase 1) =====
      case 'width':
        this.parseWidth(value, params);
        break;

      case 'height':
        this.parseHeight(value, params);
        break;

      case 'crop':
        this.parseCrop(value, params);
        break;

      case 'flip':
        this.parseFlip(value, params);
        break;

      case 'rotate':
        this.parseRotate(value, params);
        break;
    }
  }

  /**
   * 출력 포맷 파싱 (mp4, webm, gif 지원)
   */
  private parseFormat(value: string, params: VideoTransformParams): void {
    const allowedFormats = ['mp4', 'webm', 'gif'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as 'mp4' | 'webm' | 'gif';
    }
  }

  /**
   * 썸네일 파싱 (boolean 또는 초 단위 시간)
   */
  private parseThumbnail(value: string, params: VideoTransformParams): void {
    // "true" 문자열이면 boolean true
    if (value === 'true') {
      params.thumbnail = true;
      return;
    }

    // 숫자면 추출 시점 (초)
    const time = this.parseFloat(value);
    if (time !== undefined && time >= 0) {
      params.thumbnail = time;
    }
  }

  /**
   * 프리뷰 파싱 (boolean 또는 초 단위 길이)
   */
  private parsePreview(value: string, params: VideoTransformParams): void {
    // "true" 문자열이면 boolean true (기본 3초)
    if (value === 'true') {
      params.preview = true;
      return;
    }

    // 숫자면 프리뷰 길이 (1-10초)
    const duration = this.parseFloat(value);
    if (duration !== undefined && this.isInRange(duration, 1, 10)) {
      params.preview = duration;
    }
  }

  /**
   * GIF 시작 시점 파싱 (초 단위)
   * 0 이상의 값만 허용
   */
  private parseStart(value: string, params: VideoTransformParams): void {
    const start = this.parseFloat(value);
    if (start !== undefined && start >= 0) {
      params.start = start;
    }
  }

  /**
   * GIF 종료 시점 파싱 (초 단위)
   * 0 이상의 값만 허용
   */
  private parseEnd(value: string, params: VideoTransformParams): void {
    const end = this.parseFloat(value);
    if (end !== undefined && end >= 0) {
      params.end = end;
    }
  }

  /**
   * GIF FPS 파싱 (1-30 fps)
   */
  private parseFps(value: string, params: VideoTransformParams): void {
    const fps = this.parseInt(value);
    if (fps !== undefined && this.isInRange(fps, 1, 30)) {
      params.fps = fps;
    }
  }

  /**
   * GIF 품질 파싱 (low, medium, high)
   */
  private parseGifQuality(value: string, params: VideoTransformParams): void {
    const allowedQualities = ['low', 'medium', 'high'];
    if (this.isAllowedValue(value, allowedQualities)) {
      params.gifQuality = value as 'low' | 'medium' | 'high';
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'video';
  }

  // ===== 기본 변환 파싱 메서드 (Phase 1) =====

  /**
   * 비디오 너비 파싱
   * 0보다 큰 양수만 허용
   */
  private parseWidth(value: string, params: VideoTransformParams): void {
    const width = this.parseInt(value);
    if (width !== undefined && width > 0) {
      params.width = width;
    }
  }

  /**
   * 비디오 높이 파싱
   * 0보다 큰 양수만 허용
   */
  private parseHeight(value: string, params: VideoTransformParams): void {
    const height = this.parseInt(value);
    if (height !== undefined && height > 0) {
      params.height = height;
    }
  }

  /**
   * 크롭 영역 파싱
   * 형식: w:h:x:y 또는 w:h:x 또는 w:h
   * - w, h: 크롭 너비와 높이 (필수, 0보다 커야 함)
   * - x, y: 시작 좌표 (선택, 기본값: 0)
   */
  private parseCrop(value: string, params: VideoTransformParams): void {
    const parts = value.split(':');

    // 최소 2개 (w, h)가 필요
    if (parts.length < 2) {
      return;
    }

    const w = this.parseInt(parts[0]);
    const h = this.parseInt(parts[1]);

    // w, h는 0보다 커야 함
    if (w === undefined || h === undefined || w <= 0 || h <= 0) {
      return;
    }

    const x = parts[2] ? this.parseInt(parts[2]) : 0;
    const y = parts[3] ? this.parseInt(parts[3]) : 0;

    // x, y가 음수이면 무시
    if (x === undefined || y === undefined || x < 0 || y < 0) {
      return;
    }

    params.crop = { w, h, x, y };
  }

  /**
   * 플립 방향 파싱
   * h, horizontal → 'horizontal'
   * v, vertical → 'vertical'
   */
  private parseFlip(value: string, params: VideoTransformParams): void {
    if (value === 'h' || value === 'horizontal') {
      params.flip = 'horizontal';
    } else if (value === 'v' || value === 'vertical') {
      params.flip = 'vertical';
    }
  }

  /**
   * 회전 각도 파싱
   * 90, 180, 270만 허용
   */
  private parseRotate(value: string, params: VideoTransformParams): void {
    const angle = this.parseInt(value);
    if (angle === 90 || angle === 180 || angle === 270) {
      params.rotate = angle;
    }
  }
}

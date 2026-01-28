import { BaseTransformParser } from '@/common/transform';
import type { ITransformParser } from '@/common/interfaces/transform-parser.interface';
import {
  AudioTransformParams,
  AudioTransformQuery,
} from '../../types/audio-transform.types';

export class AudioTransformParser
  extends BaseTransformParser<AudioTransformQuery, AudioTransformParams>
  implements ITransformParser<AudioTransformQuery, AudioTransformParams>
{
  protected parseBooleanOption(
    key: string,
    params: AudioTransformParams,
  ): void {
    // Phase 2: normalize boolean 파라미터
    if (key === 'normalize') params.normalize = true;
  }

  protected parseKeyValueOption(
    key: string,
    value: string,
    params: AudioTransformParams,
  ): void {
    switch (key) {
      case 'format':
        this.parseFormat(value, params);
        break;
      case 'bitrate':
        params.bitrate = value;
        break;
      case 'samplerate': {
        const sampleRate = this.parseInt(value);
        if (sampleRate !== undefined) params.sampleRate = sampleRate;
        break;
      }
      case 'channels': {
        const channels = this.parseInt(value);
        if (channels !== undefined && this.isInRange(channels, 1, 2)) {
          params.channels = channels;
        }
        break;
      }
      case 'quality': {
        const quality = this.parseInt(value);
        if (quality !== undefined && this.isInRange(quality, 1, 100)) {
          params.quality = quality;
        }
        break;
      }
      case 'start': {
        const start = this.parseFloat(value);
        if (start !== undefined && start >= 0) {
          params.start = start;
        }
        break;
      }
      case 'end': {
        const end = this.parseFloat(value);
        if (end !== undefined && end >= 0) {
          params.end = end;
        }
        break;
      }
      case 'duration': {
        const duration = this.parseFloat(value);
        if (duration !== undefined && duration > 0) {
          params.duration = duration;
        }
        break;
      }
      case 'fade': {
        const fade = this.parseFloat(value);
        if (fade !== undefined && fade > 0) {
          params.fade = fade;
        }
        break;
      }
    }
  }

  private parseFormat(value: string, params: AudioTransformParams): void {
    const allowedFormats = ['mp3', 'wav', 'aac', 'ogg', 'flac', 'm4a', 'auto'];
    if (this.isAllowedValue(value, allowedFormats)) {
      params.format = value as
        | 'mp3'
        | 'wav'
        | 'aac'
        | 'ogg'
        | 'flac'
        | 'm4a'
        | 'auto';
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'audio';
  }
}

import { BaseTransformQuery, BaseTransformResult } from '@/common/transform';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface AudioTransformQuery extends BaseTransformQuery {}

/**
 * 오디오 변환 파라미터
 * Audio 모듈에서 실제로 사용하는 파라미터만 정의
 *
 * 구현 상태 범례:
 * - ✅ IMPLEMENTED: 완전히 구현됨
 */
export interface AudioTransformParams {
  // ===== 오디오 코덱 설정 =====
  /** ✅ IMPLEMENTED - 비트레이트 (예: "128k", "192k", "320k") */
  bitrate?: string;

  /** ✅ IMPLEMENTED - 샘플레이트 (예: 44100, 48000, 96000 Hz) */
  sampleRate?: number;

  /** ✅ IMPLEMENTED - 채널 수 (1=모노, 2=스테레오) */
  channels?: number;

  /** ✅ IMPLEMENTED - 품질 (1 ~ 100) */
  quality?: number;

  // ===== 시간 제어 (Phase 2) =====
  /** ✅ IMPLEMENTED (Phase 2) - 시작 시간 (초) */
  start?: number;

  /** ✅ IMPLEMENTED (Phase 2) - 종료 시간 (초) */
  end?: number;

  /** ✅ IMPLEMENTED (Phase 2) - 재생 시간 (초) */
  duration?: number;

  // ===== 효과 (Phase 2) =====
  /** ✅ IMPLEMENTED (Phase 2) - 볼륨 정규화 */
  normalize?: boolean;

  /** ✅ IMPLEMENTED (Phase 2) - 페이드 효과 (초, fadein/fadeout) */
  fade?: number;

  // ===== 출력 설정 =====
  /** ✅ IMPLEMENTED - 출력 포맷 (wma, opus는 인식만 가능, 변환 불가) */
  format?: 'mp3' | 'wav' | 'aac' | 'ogg' | 'flac' | 'm4a' | 'auto';
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface AudioTransformResult extends BaseTransformResult {}

/**
 * 오디오 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasAudioTransform(params: AudioTransformParams): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

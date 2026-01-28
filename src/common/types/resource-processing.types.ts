import type { BaseTransformParams } from '@/common/transform/transform.types';
import type { FastifyReply, FastifyRequest } from 'fastify';

/**
 * 리소스 처리 컨텍스트
 * 3-tier 처리에 필요한 모든 정보
 */
export interface ResourceProcessingContext {
  // 요청 정보
  request: FastifyRequest;
  response: FastifyReply;
  storageType: string;
  filePath: string;

  // 리소스 메타데이터
  resourceType: string; // 'audio', 'video', etc.
  resourceTypeEnum: string; // ResourceType enum 값 ('VIDEO', 'AUDIO', etc.)
  fileExtension?: string;

  // 변환 파라미터
  transformParams: BaseTransformParams;
  hasTransform: boolean;

  // 크레딧 관리
  creditExhausted?: boolean; // 무료 사용자의 크레딧 소진 여부

  // 타이머 (PerformanceTimer 타입)
  timer: {
    startTime: number;
    getDuration: () => number;
  };

  // Tier 결정 (Orchestrator에서 설정)
  tierDecision?: TierDecision;
}

/**
 * Tier 선택 결정
 *
 * @remarks
 * - redirect: 초대용량 파일 → S3 Pre-signed URL 리다이렉트
 * - streaming-transform: 대용량 파일 + 스트리밍 가능 변환 → 스트림 기반 변환
 * - streaming: 대용량 파일 + 변환 없음 → 원본 스트리밍
 * - streaming-transform-ignored: 대용량 파일 + 버퍼 필수 변환 → 변환 무시, 원본 스트리밍
 * - streaming-ffmpeg: 대용량 GIF/WebP + 비디오 변환 → FFmpeg 파이프 스트리밍
 * - buffering: 소용량 파일 → 메모리 로드 후 변환
 */
export interface TierDecision {
  tier:
    | 'redirect'
    | 'streaming-transform'
    | 'streaming'
    | 'streaming-transform-ignored'
    | 'streaming-ffmpeg'
    | 'buffering';
  fileSize: number;
  streamThreshold: number;
  redirectThreshold: number;
  reason: string;
  /** 스트리밍 변환 시 적용할 파라미터 (streaming-transform tier에서 사용) */
  streamableParams?: Record<string, unknown>;
  /** 무시된 파라미터 (버퍼 필수 파라미터, streaming-transform/streaming-transform-ignored에서 사용) */
  ignoredParams?: Record<string, unknown>;
}

/**
 * 리소스 처리 결과
 */
export interface ProcessingResult {
  success: boolean;
  sent: boolean; // 응답이 전송되었는지 여부
}

/**
 * 스트리밍 응답
 */
export interface StreamingResponse {
  stream: ReadableStream;
  contentType: string;
  contentLength?: number;
}

/**
 * 버퍼 응답
 */
export interface BufferResponse {
  buffer: Buffer;
  contentType: string;
}

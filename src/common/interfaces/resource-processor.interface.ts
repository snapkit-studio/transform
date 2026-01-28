import { ResourceType } from '../types/cdn.types';

/**
 * 모든 리소스 프로세서가 구현해야 하는 공통 인터페이스
 */
export interface ResourceProcessor {
  /**
   * 지원하는 파일 포맷 목록
   */
  readonly supportedFormats: string[];

  /**
   * 리소스 타입 (image, video, audio, document, font)
   */
  readonly resourceType: ResourceType;

  /**
   * 리소스 처리 메인 메서드
   * @param params 처리 파라미터
   * @returns 처리된 리소스 버퍼
   */
  process(params: ProcessParams): Promise<ProcessResult>;

  /**
   * 요청 파라미터 검증
   * @param params 검증할 파라미터
   * @returns 검증 통과 여부
   */
  validate(params: ValidationParams): Promise<boolean>;

  /**
   * 지원하는 포맷인지 확인
   * @param format 파일 확장자
   */
  supportsFormat(format: string): boolean;
}

/**
 * 리소스 처리 입력 파라미터
 */
export interface ProcessParams {
  /**
   * 조직 이름
   */
  organizationName: string;

  /**
   * 파일 경로 (조직 이름 이후의 경로)
   */
  filePath: string;

  /**
   * 변환 파라미터 (쿼리스트링에서 파싱)
   */
  transform?: Record<string, any>;

  /**
   * 외부 URL (url 파라미터로 제공된 경우)
   */
  url?: string;

  /**
   * 원본 파일 포맷
   */
  sourceFormat: string;

  /**
   * 요청 헤더
   */
  headers?: Record<string, string>;
}

/**
 * 리소스 처리 결과
 */
export interface ProcessResult {
  /**
   * 처리된 리소스 데이터
   */
  buffer: Buffer;

  /**
   * Content-Type
   */
  contentType: string;

  /**
   * 추가 응답 헤더
   */
  headers?: Record<string, string>;

  /**
   * 캐시 TTL (초 단위)
   */
  cacheTTL?: number;

  /**
   * 메타데이터
   */
  metadata?: {
    width?: number;
    height?: number;
    duration?: number;
    size: number;
    format: string;
  };
}

/**
 * 검증 파라미터
 */
export interface ValidationParams {
  /**
   * 파일 포맷
   */
  format: string;

  /**
   * 파일 크기 (바이트)
   */
  fileSize?: number;

  /**
   * 변환 파라미터
   */
  transform?: Record<string, any>;

  /**
   * 추가 제약사항
   */
  constraints?: {
    maxWidth?: number;
    maxHeight?: number;
    maxDuration?: number;
    maxPages?: number;
  };
}

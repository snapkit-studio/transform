/**
 * 공통 Transform 타입 정의
 * 모든 CDN 리소스 타입(Image, Video, Audio, Document, Font)에서 사용
 */

/**
 * HTTP 쿼리 파라미터의 기본 타입
 * 모든 리소스 타입의 쿼리 파라미터가 확장해야 하는 베이스 인터페이스
 */
export interface BaseTransformQuery {
  /** CloudFront URL (경로 대신 사용 가능) */
  url?: string;

  /** Transform 파라미터 문자열 (콤마 구분, key:value 형식) */
  transform?: string;
}

/**
 * 파싱된 Transform 파라미터의 기본 타입
 * 모든 리소스 타입에 공통으로 사용되는 파라미터
 */
export interface BaseTransformParams {
  // ===== 크기 조정 =====
  /** 너비 (픽셀) */
  width?: number;

  /** 높이 (픽셀) */
  height?: number;

  /** Device Pixel Ratio (1.0 ~ 4.0) - 고밀도 화면 지원 */
  dpr?: number;

  // ===== 출력 설정 =====
  /** 출력 포맷 (각 리소스별로 지원 포맷이 다름) */
  format?: string;

  /** 품질 (1 ~ 100) */
  quality?: number;

  /**
   * Content-Disposition 제어
   * - undefined: inline (기본값, 브라우저에서 표시)
   * - '1': attachment (원본 파일명으로 다운로드)
   * - 'filename': attachment (커스텀 파일명으로 다운로드)
   */
  disposition?: string;
}

/**
 * 변환 실패 사유 타입
 * End user가 이해하기 쉬운 에러 카테고리
 */
export type TransformFailureReason =
  // 크기 관련
  | 'image-too-large-for-format' // 이미지가 선택한 포맷에 비해 너무 큼
  | 'output-size-exceeded' // 변환 후 이미지 크기가 제한을 초과
  | 'file-size-exceeded' // 원본 파일이 처리 가능한 크기 초과 (기존)
  // 포맷 관련
  | 'format-conversion-failed' // 포맷 변환 실패
  | 'unsupported-format' // 지원하지 않는 포맷
  | 'corrupted-image' // 손상된 이미지 파일
  // 리소스 관련
  | 'memory-limit-exceeded' // 메모리 부족
  | 'pixel-limit-exceeded' // 픽셀 수 초과 (고해상도 이미지)
  | 'processing-timeout' // 처리 시간 초과 (timeout에서 변경)
  // 파라미터 관련
  | 'invalid-parameters' // 잘못된 변환 옵션
  // 기타
  | 'timeout' // 처리 시간 초과 (하위 호환성 유지)
  | 'transform-failed'; // 알 수 없는 오류 (기존, fallback)

/**
 * Transform 변환 결과의 기본 타입
 * 모든 리소스 타입의 변환 결과가 포함해야 하는 기본 필드
 */
export interface BaseTransformResult {
  /** 변환된 리소스 버퍼 */
  buffer: Buffer;

  /** Content-Type (예: "image/webp", "video/mp4") */
  contentType: string;

  /** 원본 리소스 여부 (변환 실패 시 true) */
  isOriginal: boolean;

  /** 변환 실패 사유 (isOriginal이 true일 때만 설정됨) */
  failureReason?: TransformFailureReason;

  /** 사용자 친화적 에러 메시지 (영어) */
  failureMessage?: string;

  /** 문제 해결 방법 제안 */
  failureSuggestion?: string;
}

/**
 * Transform 파라미터 파싱 옵션
 * 파서 동작을 제어하는 옵션
 */
export interface ParseOptions {
  /** 알 수 없는 파라미터를 무시할지 여부 (기본: true) */
  ignoreUnknown?: boolean;

  /** 엄격 모드 활성화 여부 (기본: false) */
  strictMode?: boolean;
}

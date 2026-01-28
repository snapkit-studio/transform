/**
 * 타임아웃 설정 중앙화
 *
 * 타임아웃 체인 구조:
 * S3_FETCH (25s) → SHARP_PROCESSING (30s) → CONTROLLER_TOTAL (50s) → FASTIFY_CONNECTION (60s)
 *
 * 각 단계는 이전 단계보다 여유를 두어 graceful error handling 가능
 */
export const TIMEOUT_CONFIG = {
  /**
   * S3 fetch 타임아웃 (25초)
   * - S3에서 원본 이미지 다운로드 최대 시간
   * - CloudFront origin timeout보다 짧아야 함
   */
  S3_FETCH: 25000,

  /**
   * CloudFront fetch 타임아웃 (25초)
   * - CloudFront URL에서 이미지 fetch 최대 시간
   * - S3_FETCH와 동일하게 설정
   */
  CLOUDFRONT_FETCH: 25000,

  /**
   * Sharp 이미지 처리 타임아웃 (30초)
   * - AVIF 변환 등 고품질 압축 처리 시간 확보
   * - S3 fetch 완료 후 변환 시간
   */
  SHARP_PROCESSING: 30000,

  /**
   * Controller 전체 요청 처리 타임아웃 (50초)
   * - S3 fetch + 변환 + 응답 생성 전체 시간
   * - CloudFront origin timeout (60초)보다 10초 짧음
   */
  CONTROLLER_TOTAL: 50000,

  /**
   * Fastify connection 타임아웃 (120초)
   * - HTTP 연결 전체 타임아웃
   * - 모든 처리가 완료될 수 있는 최대 시간
   * - CloudFront Response timeout(120초)과 동일하게
   */
  FASTIFY_CONNECTION: 120000,
} as const;

/**
 * 타임아웃 체인 검증
 * 각 단계가 올바른 순서로 설정되었는지 확인
 */
export function validateTimeoutChain(): void {
  const timeouts = [
    TIMEOUT_CONFIG.S3_FETCH,
    TIMEOUT_CONFIG.SHARP_PROCESSING,
    TIMEOUT_CONFIG.CONTROLLER_TOTAL,
    TIMEOUT_CONFIG.FASTIFY_CONNECTION,
  ];

  for (let i = 0; i < timeouts.length - 1; i++) {
    if (timeouts[i] >= timeouts[i + 1]) {
      throw new Error(
        `타임아웃 체인 오류: 각 단계는 이전 단계보다 커야 합니다. ` +
          `(단계 ${i}: ${timeouts[i]}ms, 단계 ${i + 1}: ${timeouts[i + 1]}ms)`,
      );
    }
  }
}

// 애플리케이션 시작 시 검증
validateTimeoutChain();

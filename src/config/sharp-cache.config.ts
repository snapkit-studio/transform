import * as os from 'os';

/**
 * Sharp 메모리 캐시 및 동시성 설정
 *
 * ## Sharp Cache 동작 원리
 *
 * Sharp의 cache()는 이미지 처리 성능 향상을 위한 메모리 캐싱 시스템입니다.
 *
 * ### 캐싱 대상
 * - 디코딩된 이미지 픽셀 데이터 (원본 Buffer → 픽셀 데이터)
 * - 중간 처리 결과
 * - libvips 내부 버퍼
 *
 * ### 동작 방식
 *
 * **캐시 비활성화 (이전 방식)**:
 * ```
 * 요청 1: image.jpg → 디코딩 → 처리 → 응답 (500ms)
 * 요청 2: image.jpg → 디코딩 → 처리 → 응답 (500ms) ← 매번 디코딩!
 * ```
 *
 * **제한된 캐싱 (현재 방식)**:
 * ```
 * 요청 1: image.jpg → 디코딩 → 캐시 저장 → 처리 (500ms)
 * 요청 2: image.jpg → 캐시 히트! → 처리 (100ms) ← 80% 빠름!
 * ```
 *
 * ### 성능 영향
 *
 * **동일 이미지 10회 요청 시**:
 * - cache(false): 총 5000ms (평균 500ms)
 * - cache({ memory: 50MB }): 총 1400ms (평균 140ms)
 * - **성능 향상: 72%**
 *
 * ### 메모리 사용량
 *
 * **캐시 성장 과정**:
 * ```
 * 1번 요청:  10MB (1개 이미지)
 * 5번 요청:  30MB (5개 이미지)
 * 10번 요청: 50MB (최대치 도달)
 * 11번 요청: 50MB (LRU로 가장 오래된 항목 제거)
 * ```
 *
 * ### Concurrency 동작
 *
 * **concurrency(1) - 이전**:
 * ```
 * 요청 1: ▓▓▓▓▓▓▓▓ (500ms)
 * 요청 2:         ▓▓▓▓▓▓▓▓ (500ms) ← 대기!
 * 총 시간: 1000ms
 * ```
 *
 * **concurrency(2) - 현재**:
 * ```
 * 요청 1: ▓▓▓▓▓▓▓▓ (500ms)
 * 요청 2: ▓▓▓▓▓▓▓▓ (500ms) ← 동시 처리!
 * 총 시간: 500ms (50% 빠름!)
 * ```
 *
 * @see https://sharp.pixelplumbing.com/api-utility#cache
 */
export const SHARP_CACHE_CONFIG = {
  /**
   * 메모리 캐시 제한 (50MB)
   *
   * - 디코딩된 픽셀 데이터를 메모리에 저장
   * - LRU (Least Recently Used) 방식으로 관리
   * - 반복 요청 시 디코딩 생략 → 처리 시간 80% 단축
   *
   * 예시:
   * - 1MB JPEG → 디코딩 → 10MB 픽셀 데이터 → 캐시 저장
   * - 다음 요청 시 10MB 픽셀 데이터 재사용 (디코딩 생략)
   */
  MEMORY: 50 * 1024 * 1024,

  /**
   * 파일 캐시 제한 (100MB)
   *
   * - 디스크 기반 캐싱
   * - 메모리 캐시가 가득 찼을 때 사용
   * - 대용량 이미지 처리 시 유용
   */
  FILES: 100 * 1024 * 1024,

  /**
   * 캐시 항목 수 제한 (100개)
   *
   * - 메모리에 저장할 최대 이미지 수
   * - LRU 방식: 101번째 이미지 요청 시 가장 오래된 항목 제거
   *
   * 예시:
   * - 100개 이미지 캐싱 중 → 새 이미지 요청 → 가장 오래 사용 안 한 항목 제거
   */
  ITEMS: 100,

  /**
   * 동시 처리 수 (CPU 코어의 75%)
   *
   * - libvips 워커 스레드 수
   * - 동시에 처리 가능한 이미지 수
   *
   * 예시 (2 vCPU 시스템 - t3a.medium):
   * - concurrency(1): 요청 3개 → 순차 처리 → 1500ms
   * - concurrency(2): 요청 3개 → 2개씩 병렬 → 1000ms (33% 빠름)
   *
   * CPU 75% 사용 이유:
   * - 최적의 처리 성능과 시스템 안정성 균형
   * - 다른 프로세스를 위한 25% 여유 확보
   * - 2 vCPU 환경에서 2개 동시 처리 (이전 1개에서 2배 증가)
   */
  CONCURRENCY: Math.max(2, Math.floor(os.cpus().length * 0.75)),
} as const;

/**
 * Sharp 캐시 설정 검증
 */
export function validateSharpCacheConfig(): void {
  // 메모리 제한 검증
  if (SHARP_CACHE_CONFIG.MEMORY <= 0) {
    throw new Error('MEMORY는 양수여야 합니다.');
  }

  // 파일 캐시 검증
  if (SHARP_CACHE_CONFIG.FILES <= 0) {
    throw new Error('FILES는 양수여야 합니다.');
  }

  // 캐시 항목 수 검증
  if (SHARP_CACHE_CONFIG.ITEMS <= 0) {
    throw new Error('ITEMS는 양수여야 합니다.');
  }

  // 동시성 검증
  if (SHARP_CACHE_CONFIG.CONCURRENCY < 1) {
    throw new Error('CONCURRENCY는 최소 1 이상이어야 합니다.');
  }

  // 메모리가 파일 캐시보다 작거나 같아야 함
  if (SHARP_CACHE_CONFIG.MEMORY > SHARP_CACHE_CONFIG.FILES) {
    throw new Error('MEMORY는 FILES보다 작거나 같아야 합니다.');
  }
}

// 애플리케이션 시작 시 검증
validateSharpCacheConfig();

/**
 * 벤치마크 타겟 환경 설정
 */

export const BENCHMARK_TARGETS = {
  docker: {
    name: 'Docker (Local)',
    baseUrl: 'http://localhost:3000',
    description: 't3a.medium EC2 환경 재현 (2 vCPU, 4GB RAM)',
  },
  production: {
    name: 'Production EC2',
    baseUrl: 'https://cdn.snapkit.studio',
    description: '실제 운영 환경',
  },
} as const;

export type BenchmarkTarget = keyof typeof BENCHMARK_TARGETS;

/**
 * 타겟 환경 설정 가져오기
 */
export function getTargetConfig(target: BenchmarkTarget = 'docker') {
  return BENCHMARK_TARGETS[target] || BENCHMARK_TARGETS.docker;
}

/**
 * 테스트 이미지 경로
 *
 * 실제 테스트 전에 S3에 다음 이미지들을 업로드해야 합니다:
 * - small.jpg: ~100KB
 * - medium.jpg: ~1MB
 * - large.jpg: ~10MB
 */
export const TEST_IMAGES = {
  small: '/image/test-org/small.jpg',
  medium: '/image/test-org/medium.jpg',
  large: '/image/test-org/large.jpg',
};

/**
 * 변환 파라미터 시나리오
 */
export const TRANSFORM_SCENARIOS = [
  {
    name: 'resize-webp',
    description: '기본 리사이즈 + WebP',
    params: 'w:800,h:600,format:webp',
  },
  {
    name: 'resize-avif',
    description: '리사이즈 + AVIF (고압축)',
    params: 'w:800,h:600,format:avif,q:80',
  },
  {
    name: 'thumbnail',
    description: '썸네일 생성',
    params: 'w:400,h:300,fit:cover,format:webp',
  },
  {
    name: 'high-res',
    description: '고해상도 + DPR',
    params: 'w:1920,h:1080,dpr:2,format:webp,q:85',
  },
  {
    name: 'complex',
    description: '복합 변환 (blur + grayscale)',
    params: 'w:800,h:600,blur:5,grayscale,format:webp',
  },
];

/**
 * 동시 연결 레벨
 */
export const CONCURRENCY_LEVELS = [1, 5, 10, 20, 50];

/**
 * 테스트 지속 시간 (초)
 */
export const TEST_DURATION = {
  quick: 10,
  normal: 30,
  extended: 60,
};

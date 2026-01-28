import { ResourceType } from '../common/types/cdn.types';

/**
 * SNS 플랫폼별 이미지 preset 설정
 * OG(Open Graph) 태그 및 SNS 공유에 최적화된 사이즈
 */
export const SNS_PRESETS = {
  facebook_og: {
    width: 1200,
    height: 630,
    fit: 'cover' as const,
    description: 'Facebook Open Graph (1.91:1 비율)',
  },
  instagram_post: {
    width: 1080,
    height: 1080,
    fit: 'cover' as const,
    description: 'Instagram 포스트 (1:1 비율)',
  },
  instagram_story: {
    width: 1080,
    height: 1920,
    fit: 'cover' as const,
    description: 'Instagram 스토리 (9:16 비율)',
  },
  twitter_card: {
    width: 1200,
    height: 628,
    fit: 'cover' as const,
    description: 'Twitter Card (1.91:1 비율)',
  },
  linkedin_post: {
    width: 1200,
    height: 627,
    fit: 'cover' as const,
    description: 'LinkedIn 포스트 (1.91:1 비율)',
  },
} as const;

/**
 * Preset 이름 타입
 */
export type PresetName = keyof typeof SNS_PRESETS;

/**
 * CDN 전역 설정
 */
export const CDN_CONFIG = {
  /**
   * API 버전
   */
  VERSION: 'v1',

  /**
   * 기본 경로
   */
  BASE_PATH: '/cdn',

  /**
   * 리소스 타입별 제한 설정
   */
  RESOURCE_LIMITS: {
    [ResourceType.IMAGE]: {
      MAX_INPUT_SIZE: 50 * 1024 * 1024, // 50MB
      MAX_INPUT_PIXELS: 67108864, // 8192 x 8192
      MAX_RESIZE_WIDTH: 4096,
      MAX_RESIZE_HEIGHT: 4096,
      MAX_BLUR: 20,
      MIN_QUALITY: 1,
      MAX_QUALITY: 100,
      MIN_DPR: 1.0,
      MAX_DPR: 4.0,
      DEFAULT_CACHE_TTL: 31536000, // 1년 (초)
    },
    [ResourceType.VIDEO]: {
      MAX_INPUT_SIZE: 500 * 1024 * 1024, // 500MB
      MAX_DURATION: 600, // 10분 (초)
      MAX_RESOLUTION_WIDTH: 3840, // 4K
      MAX_RESOLUTION_HEIGHT: 2160,
      MAX_BITRATE: 10000, // 10 Mbps (kbps)
      DEFAULT_CACHE_TTL: 15552000, // 6개월 (초)
    },
    [ResourceType.AUDIO]: {
      MAX_INPUT_SIZE: 100 * 1024 * 1024, // 100MB
      MAX_DURATION: 3600, // 1시간 (초)
      MAX_BITRATE: 320, // 320 kbps
      MAX_SAMPLE_RATE: 48000, // 48kHz
      DEFAULT_CACHE_TTL: 15552000, // 6개월 (초)
    },
    [ResourceType.DOCUMENT]: {
      MAX_INPUT_SIZE: 50 * 1024 * 1024, // 50MB
      MAX_PAGES: 100,
      MAX_PAGE_WIDTH: 2480, // A4 at 300 DPI
      MAX_PAGE_HEIGHT: 3508,
      DEFAULT_CACHE_TTL: 2592000, // 1개월 (초)
    },
    [ResourceType.FONT]: {
      MAX_INPUT_SIZE: 10 * 1024 * 1024, // 10MB
      MAX_SUBSET_SIZE: 5 * 1024 * 1024, // 5MB
      DEFAULT_CACHE_TTL: 31536000, // 1년 (초)
    },
    [ResourceType.LOTTIE]: {
      MAX_INPUT_SIZE: 5 * 1024 * 1024, // 5MB
      MAX_ANIMATION_DURATION: 60, // 60초
      MAX_FRAME_RATE: 60, // 60fps
      DEFAULT_CACHE_TTL: 15552000, // 6개월 (초)
    },
    [ResourceType.SPREADSHEET]: {
      MAX_INPUT_SIZE: 20 * 1024 * 1024, // 20MB
      MAX_ROWS: 100000, // 최대 행 수
      MAX_COLUMNS: 1000, // 최대 컬럼 수
      DEFAULT_CACHE_TTL: 2592000, // 1개월 (초)
    },
    [ResourceType.MODEL]: {
      MAX_INPUT_SIZE: 50 * 1024 * 1024, // 50MB
      MAX_VERTICES: 10000000, // 최대 정점 수
      MAX_TRIANGLES: 5000000, // 최대 삼각형 수
      DEFAULT_CACHE_TTL: 2592000, // 1개월 (초)
    },
  },

  /**
   * 리소스 타입별 타임아웃 설정 (밀리초)
   */
  RESOURCE_TIMEOUTS: {
    [ResourceType.IMAGE]: 50000, // 50초 (기존 값 유지)
    [ResourceType.VIDEO]: 120000, // 2분
    [ResourceType.AUDIO]: 60000, // 1분
    [ResourceType.DOCUMENT]: 90000, // 1분 30초
    [ResourceType.FONT]: 30000, // 30초
    [ResourceType.LOTTIE]: 45000, // 45초
    [ResourceType.SPREADSHEET]: 60000, // 1분
    [ResourceType.MODEL]: 90000, // 1분 30초
  },

  /**
   * 리소스 타입별 처리 우선순위
   */
  PROCESSING_PRIORITY: {
    [ResourceType.IMAGE]: 1, // 높음
    [ResourceType.FONT]: 2,
    [ResourceType.LOTTIE]: 3,
    [ResourceType.DOCUMENT]: 4,
    [ResourceType.SPREADSHEET]: 5,
    [ResourceType.AUDIO]: 6,
    [ResourceType.VIDEO]: 7,
    [ResourceType.MODEL]: 8, // 낮음 (가장 무거움)
  },

  /**
   * 캐시 헤더 설정
   */
  CACHE_HEADERS: {
    PUBLIC: 'public',
    IMMUTABLE: 'immutable',
    MAX_AGE_PREFIX: 'max-age=',
  },

  /**
   * 에러 폴백 설정
   */
  ERROR_FALLBACK: {
    RETURN_ORIGINAL: true, // 변환 실패 시 원본 반환
    RETURN_PLACEHOLDER: false, // 플레이스홀더 이미지 반환
  },
} as const;

/**
 * 리소스 타입별 제한 조회
 */
export function getResourceLimits(
  resourceType: ResourceType,
): (typeof CDN_CONFIG.RESOURCE_LIMITS)[ResourceType] {
  return CDN_CONFIG.RESOURCE_LIMITS[resourceType];
}

/**
 * 리소스 타입별 타임아웃 조회
 */
export function getResourceTimeout(resourceType: ResourceType): number {
  return CDN_CONFIG.RESOURCE_TIMEOUTS[resourceType] as number;
}

/**
 * 리소스 타입별 캐시 TTL 조회
 */
export function getDefaultCacheTTL(resourceType: ResourceType): number {
  const limits = CDN_CONFIG.RESOURCE_LIMITS[resourceType] as unknown as {
    DEFAULT_CACHE_TTL: number;
  };
  return limits.DEFAULT_CACHE_TTL;
}

/**
 * CDN 경로 생성
 */
export function buildCdnPath(
  resourceType: ResourceType,
  organizationId: string,
  filePath: string,
): string {
  return `${CDN_CONFIG.BASE_PATH}/${CDN_CONFIG.VERSION}/${resourceType}/${organizationId}/${filePath}`;
}

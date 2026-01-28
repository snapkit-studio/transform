/**
 * 리소스별 파일 크기 및 처리 제한 설정
 * t3a.medium EC2 인스턴스 기준 (2 vCPU, 4GB RAM)
 */

export enum ResourceType {
  VIDEO = 'video',
  AUDIO = 'audio',
  DOCUMENT = 'document',
  FONT = 'font',
  IMAGE = 'image',
  ICON = 'icon',
  LOTTIE = 'lottie',
  MARKDOWN = 'markdown',
  SPREADSHEET = 'spreadsheet',
}

export interface ResourceLimit {
  /** 기본 최대 파일 크기 (bytes) */
  DEFAULT_MAX_SIZE: number;
  /** 처리 타임아웃 (ms) */
  TIMEOUT: number;
  /** 최대 동시 처리 개수 */
  MAX_CONCURRENT: number;
}

export interface VideoLimit extends ResourceLimit {
  /** 숏폼 동영상 특별 제한 */
  SHORTFORM: {
    MAX_SIZE: number;
    MAX_DURATION: number;
    MAX_WIDTH: number;
    MAX_HEIGHT: number;
    PRIORITY: string;
  };
  /** 저해상도 특별 제한 */
  LOW_RES: {
    MAX_SIZE: number;
    MAX_WIDTH: number;
    MAX_HEIGHT: number;
  };
}

export interface AudioLimit extends ResourceLimit {
  SHORTFORM: {
    MAX_SIZE: number;
    MAX_DURATION: number;
  };
}

/**
 * 리소스별 제한 설정
 */
export const RESOURCE_LIMITS = {
  VIDEO: {
    DEFAULT_MAX_SIZE: 80 * 1024 * 1024, // 80MB (메모리 효율화)
    SHORTFORM: {
      MAX_SIZE: 150 * 1024 * 1024, // 150MB (숏폼 특별 허용)
      MAX_DURATION: 180, // 3분
      MAX_WIDTH: 1080,
      MAX_HEIGHT: 1920,
      PRIORITY: 'high',
    },
    LOW_RES: {
      MAX_SIZE: 200 * 1024 * 1024, // 200MB (저해상도는 더 관대)
      MAX_WIDTH: 1280,
      MAX_HEIGHT: 720,
    },
    TIMEOUT: 90000, // 90초
    MAX_CONCURRENT: 1, // 한 번에 1개만
  },

  AUDIO: {
    DEFAULT_MAX_SIZE: 60 * 1024 * 1024, // 60MB (여유 확보)
    SHORTFORM: {
      MAX_SIZE: 100 * 1024 * 1024, // 100MB (3분 고품질)
      MAX_DURATION: 180, // 3분
    },
    TIMEOUT: 45000, // 45초
    MAX_CONCURRENT: 2,
  },

  DOCUMENT: {
    DEFAULT_MAX_SIZE: 30 * 1024 * 1024, // 30MB (대형 PDF 지원)
    MAX_PAGES: 100, // 100 페이지로 확대
    TIMEOUT: 60000, // 60초
    MAX_CONCURRENT: 2,
  },

  FONT: {
    DEFAULT_MAX_SIZE: 15 * 1024 * 1024, // 15MB (대형 폰트 지원)
    TIMEOUT: 30000, // 30초
    MAX_CONCURRENT: 3,
  },

  IMAGE: {
    DEFAULT_MAX_SIZE: 50 * 1024 * 1024, // 50MB
    TIMEOUT: 60000, // 60초 (대형 이미지 WebP/AVIF 변환 타임아웃 방지)
    MAX_CONCURRENT: 3, // 메모리 안정성을 위해 4에서 3으로 하향 (대용량 이미지 동시 처리 시 안전)
    // Sharp 관련 설정: 16K 해상도 지원 (1098x14004와 같은 세로로 긴 이미지 처리)
    MAX_INPUT_PIXELS: 268435456, // 16384 x 16384 (67M → 268M)
    /**
     * AVIF 포맷 전용 안전한 처리 픽셀 수 제한 (메모리 보호)
     *
     * AVIF는 극도로 높은 압축률(JPEG 대비 50%+)을 가져서
     * 파일 크기가 작아도 디코딩 시 메모리가 폭발할 수 있음.
     * - 예: 472KB 파일 (4392×16384) → 디코딩 시 ~287MB+ 메모리 사용
     * - 5000만 픽셀 × 4 bytes = 200MB, 처리 버퍼 포함 ~400MB
     * - 이 제한을 초과하면 변환 없이 원본 반환
     */
    AVIF_MAX_SAFE_PIXELS: 50_000_000, // 5000만 픽셀 (약 7000×7000)
    MAX_RESIZE_WIDTH: 16384, // 4096 → 16384 (4배 증가)
    MAX_RESIZE_HEIGHT: 16384, // 4096 → 16384 (4배 증가)
    MAX_EXTRACT_WIDTH: 16384, // 4096 → 16384
    MAX_EXTRACT_HEIGHT: 16384, // 4096 → 16384
    MAX_BLUR: 20,
    MIN_DPR: 1.0,
    MAX_DPR: 4.0,
    MIN_QUALITY: 1,
    MAX_QUALITY: 100,

    /**
     * Optimistic Pre-Process 최적화 설정
     *
     * 대용량 이미지(50MB+)에 리사이징/추출 파라미터가 있을 때
     * 예상 출력 크기를 계산하여 버퍼링 처리로 전환할지 결정
     *
     * 예시:
     * - 원본: 100MB GIF (3000x3000)
     * - 요청: w=500
     * - 예상 출력: ~2.8MB (500x500)
     * - 버퍼링 처리로 전환 → 포맷 변환(WebP) 가능
     */

    /** 선처리 최적화 최대 입력 크기 (이 크기 이상은 예측 미적용) */
    OPTIMISTIC_PRE_PROCESS_MAX_INPUT: 150 * 1024 * 1024, // 150MB

    /**
     * 안전 마진 (예측 오차 대비)
     * 예: 1.3 = 예상 크기가 임계값의 77% 이하일 때만 버퍼링 허용
     */
    OPTIMISTIC_PRE_PROCESS_SAFETY_MARGIN: 1.3, // 30% 여유
  },

  ICON: {
    DEFAULT_MAX_SIZE: 10 * 1024 * 1024, // 10MB (복잡한 SVG 지원)
    TIMEOUT: 30000,
    MAX_CONCURRENT: 3,
  },

  LOTTIE: {
    DEFAULT_MAX_SIZE: 25 * 1024 * 1024, // 25MB (복잡한 애니메이션 지원)
    TIMEOUT: 45000,
    MAX_CONCURRENT: 2,
  },

  MARKDOWN: {
    DEFAULT_MAX_SIZE: 30 * 1024 * 1024, // 30MB (대형 문서 지원)
    TIMEOUT: 30000,
    MAX_CONCURRENT: 3,
  },

  SPREADSHEET: {
    DEFAULT_MAX_SIZE: 30 * 1024 * 1024, // 30MB (대형 스프레드시트 지원)
    TIMEOUT: 60000,
    MAX_CONCURRENT: 2,
  },
} as const;

/**
 * 파일 크기별 처리 전략
 */
export enum FileSizeStrategy {
  /** 버퍼 방식: 전체 파일을 메모리에 로드 (변환 가능) */
  BUFFER = 'buffer',
  /** 스트리밍 방식: 메모리 효율적 전달 (변환 불가) */
  STREAM = 'stream',
  /** 리다이렉트 방식: S3 Pre-signed URL로 직접 전달 */
  REDIRECT = 'redirect',
}

/**
 * 전역 파일 크기별 처리 전략 임계값 (Fallback)
 * 리소스 타입을 알 수 없는 경우 사용
 *
 * Tier 1: < 20MB → Buffer (기존 방식, 변환 가능)
 * Tier 2: 20-100MB → Stream (원본 스트리밍, 메모리 절감)
 * Tier 3: 100MB+ → Redirect (S3 직접 전달, asset-transform 우회)
 */
export const FILE_SIZE_THRESHOLDS = {
  /** 1GB 이상 파일은 S3 리다이렉트 (asset-transform 우회) */
  LARGE_FILE_REDIRECT: 1 * 1024 * 1024 * 1024, // 1GB

  /** 20MB 이상 파일은 스트리밍 처리 (메모리 효율) */
  BUFFER_TO_STREAM: 20 * 1024 * 1024, // 20MB
} as const;

/**
 * 리소스별 파일 크기 처리 전략 임계값
 *
 * t3a.medium EC2 인스턴스 기준 (2 vCPU, 4GB RAM)
 * - PM2 클러스터: 2개 인스턴스
 * - 인스턴스당 heap limit: 1536MB
 * - 실제 처리 가능 메모리: ~1000MB
 * - 안전 임계값 (80%): 800MB
 * - 안전 버퍼 (20%): 메모리 × 1.2
 *
 * 계산 공식:
 * Buffer 임계값 = (800MB ÷ 메모리배수 ÷ 1.2) ÷ 동시처리개수
 * Redirect 임계값 = (1000MB ÷ 메모리배수 ÷ 1.2) ÷ 동시처리개수
 */
export const RESOURCE_FILE_SIZE_THRESHOLDS = {
  [ResourceType.VIDEO]: {
    /**
     * Buffer → Stream: 100MB
     * 계산: (800MB ÷ 5 ÷ 1.2) ÷ 1 = 133MB
     * 실제: 100MB (안전 마진 25%, FFmpeg 오버헤드 고려)
     * 메모리 사용: 100MB × 5 × 1 × 1.2 = 600MB
     */
    BUFFER_TO_STREAM: 100 * 1024 * 1024,

    /**
     * Stream → Redirect: 1GB
     * 대용량 비디오는 S3 리다이렉트
     * CloudFront 타임아웃(120초) 고려, 평균 전송 속도 기준
     */
    STREAM_TO_REDIRECT: 1 * 1024 * 1024 * 1024,
  },

  [ResourceType.AUDIO]: {
    /**
     * Buffer → Stream: 80MB
     * 계산: (800MB ÷ 3 ÷ 1.2) ÷ 2 = 111MB
     * 실제: 80MB (안전 마진 28%, FFmpeg 디코딩 고려)
     * 메모리 사용: 80MB × 3 × 2 × 1.2 = 576MB
     */
    BUFFER_TO_STREAM: 80 * 1024 * 1024,

    /**
     * Stream → Redirect: 500MB
     * 중간 크기 오디오 파일은 스트리밍, 초대용량만 리다이렉트
     * 평균 오디오 파일은 비디오보다 작음
     */
    STREAM_TO_REDIRECT: 500 * 1024 * 1024,
  },

  [ResourceType.DOCUMENT]: {
    /**
     * Buffer → Stream: 60MB
     * 계산: (800MB ÷ 4 ÷ 1.2) ÷ 2 = 83MB
     * 권장: 83MB × 0.7 = 60MB (안전 마진 30%)
     * 메모리 사용: 60MB × 4 × 2 × 1.2 = 576MB
     */
    BUFFER_TO_STREAM: 60 * 1024 * 1024,

    /**
     * Stream → Redirect: 500MB
     * 대부분 PDF는 500MB 미만, 초대용량만 리다이렉트
     */
    STREAM_TO_REDIRECT: 500 * 1024 * 1024,
  },

  [ResourceType.FONT]: {
    /**
     * Buffer → Stream: 80MB
     * 계산: (800MB ÷ 2 ÷ 1.2) ÷ 3 = 111MB
     * 권장: 111MB × 0.7 = 80MB (안전 마진 30%)
     * 메모리 사용: 80MB × 2 × 3 × 1.2 = 576MB
     */
    BUFFER_TO_STREAM: 80 * 1024 * 1024,

    /**
     * Stream → Redirect: 200MB
     * 대부분 폰트 파일은 20MB 미만, 매우 큰 폰트만 리다이렉트
     */
    STREAM_TO_REDIRECT: 200 * 1024 * 1024,
  },

  [ResourceType.IMAGE]: {
    /**
     * Buffer → Stream: 50MB
     * 계산: (800MB ÷ 3 ÷ 1.2) ÷ 3 = 74MB
     * 권장: 74MB × 0.7 = 50MB (안전 마진 30%)
     * 메모리 사용: 50MB × 3 × 3 × 1.2 = 540MB
     */
    BUFFER_TO_STREAM: 50 * 1024 * 1024,

    /**
     * Stream → Redirect: 500MB
     * 대부분 이미지는 500MB 미만, 초대용량만 리다이렉트
     */
    STREAM_TO_REDIRECT: 500 * 1024 * 1024,
  },

  [ResourceType.ICON]: {
    /**
     * Buffer → Stream: 80MB
     * 계산: (800MB ÷ 2 ÷ 1.2) ÷ 3 = 111MB
     * 권장: 111MB × 0.7 = 80MB (안전 마진 30%)
     * 메모리 사용: 80MB × 2 × 3 × 1.2 = 576MB
     */
    BUFFER_TO_STREAM: 80 * 1024 * 1024,

    /**
     * Stream → Redirect: 200MB
     * 대부분 아이콘은 매우 작음, 초대용량만 리다이렉트
     */
    STREAM_TO_REDIRECT: 200 * 1024 * 1024,
  },

  [ResourceType.LOTTIE]: {
    /**
     * Buffer → Stream: 80MB
     * 계산: (800MB ÷ 3 ÷ 1.2) ÷ 2 = 111MB
     * 권장: 111MB × 0.7 = 80MB (안전 마진 30%)
     * 메모리 사용: 80MB × 3 × 2 × 1.2 = 576MB
     */
    BUFFER_TO_STREAM: 80 * 1024 * 1024,

    /**
     * Stream → Redirect: 300MB
     * 복잡한 Lottie 애니메이션은 스트리밍, 초대용량만 리다이렉트
     */
    STREAM_TO_REDIRECT: 300 * 1024 * 1024,
  },

  [ResourceType.MARKDOWN]: {
    /**
     * Buffer → Stream: 80MB
     * 계산: (800MB ÷ 2 ÷ 1.2) ÷ 3 = 111MB
     * 권장: 111MB × 0.7 = 80MB (안전 마진 30%)
     * 메모리 사용: 80MB × 2 × 3 × 1.2 = 576MB
     */
    BUFFER_TO_STREAM: 80 * 1024 * 1024,

    /**
     * Stream → Redirect: 200MB
     * 대부분 마크다운은 작음, 초대용량만 리다이렉트
     */
    STREAM_TO_REDIRECT: 200 * 1024 * 1024,
  },

  [ResourceType.SPREADSHEET]: {
    /**
     * Buffer → Stream: 80MB
     * 계산: (800MB ÷ 3 ÷ 1.2) ÷ 2 = 111MB
     * 권장: 111MB × 0.7 = 80MB (안전 마진 30%)
     * 메모리 사용: 80MB × 3 × 2 × 1.2 = 576MB
     */
    BUFFER_TO_STREAM: 80 * 1024 * 1024,

    /**
     * Stream → Redirect: 400MB
     * 대형 스프레드시트는 스트리밍, 초대용량만 리다이렉트
     */
    STREAM_TO_REDIRECT: 400 * 1024 * 1024,
  },
} as const;

/**
 * 파일 크기에 따른 처리 전략 결정 (전역, Fallback)
 * 리소스 타입을 알 수 없는 경우 사용
 */
export function determineFileSizeStrategy(fileSize: number): FileSizeStrategy {
  if (fileSize >= FILE_SIZE_THRESHOLDS.LARGE_FILE_REDIRECT) {
    return FileSizeStrategy.REDIRECT;
  }

  if (fileSize >= FILE_SIZE_THRESHOLDS.BUFFER_TO_STREAM) {
    return FileSizeStrategy.STREAM;
  }

  return FileSizeStrategy.BUFFER;
}

/**
 * 리소스별 파일 크기 처리 전략 결정
 *
 * t3a.medium 인스턴스 기준으로 과학적으로 계산된 리소스별 임계값 사용
 *
 * @param fileSize - 파일 크기 (bytes)
 * @param resourceType - 리소스 타입
 * @returns 처리 전략 (BUFFER, STREAM, REDIRECT)
 */
export function determineResourceFileSizeStrategy(
  fileSize: number,
  resourceType: ResourceType,
): FileSizeStrategy {
  const thresholds = RESOURCE_FILE_SIZE_THRESHOLDS[resourceType];

  if (fileSize >= thresholds.STREAM_TO_REDIRECT) {
    return FileSizeStrategy.REDIRECT;
  }

  if (fileSize >= thresholds.BUFFER_TO_STREAM) {
    return FileSizeStrategy.STREAM;
  }

  return FileSizeStrategy.BUFFER;
}

/**
 * 비디오 메타데이터 기반 동적 크기 제한 계산
 */
export interface VideoMetadata {
  width?: number;
  height?: number;
  duration?: number; // 초 단위
  fileSize: number;
}

/**
 * 비디오 메타데이터에 따른 동적 제한 계산
 */
export function calculateVideoSizeLimit(metadata: VideoMetadata): number {
  const { width = 1920, height = 1080, duration = 0 } = metadata;

  const pixels = width * height;

  // 1. 숏폼 조건: 3분 이하 + 1080p 이하
  const isShortForm = duration > 0 && duration <= 180 && pixels <= 1920 * 1080;
  if (isShortForm) {
    return RESOURCE_LIMITS.VIDEO.SHORTFORM.MAX_SIZE;
  }

  // 2. 저해상도: 720p 이하
  const isLowRes = pixels <= 1280 * 720;
  if (isLowRes) {
    return RESOURCE_LIMITS.VIDEO.LOW_RES.MAX_SIZE;
  }

  // 3. 기본 제한
  return RESOURCE_LIMITS.VIDEO.DEFAULT_MAX_SIZE;
}

/**
 * 오디오 길이에 따른 동적 제한 계산
 */
export function calculateAudioSizeLimit(duration: number): number {
  // 3분 이하는 숏폼으로 간주
  if (duration > 0 && duration <= 180) {
    return RESOURCE_LIMITS.AUDIO.SHORTFORM.MAX_SIZE;
  }

  return RESOURCE_LIMITS.AUDIO.DEFAULT_MAX_SIZE;
}

/**
 * 리소스 타입에 따른 기본 제한 가져오기
 */
export function getResourceLimit(
  type: ResourceType,
): ResourceLimit | typeof RESOURCE_LIMITS.IMAGE {
  const typeKey = type.toUpperCase() as keyof typeof RESOURCE_LIMITS;
  return RESOURCE_LIMITS[typeKey];
}

/**
 * 파일 크기를 읽기 쉬운 형식으로 변환
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)}MB`;
}

/**
 * 메모리 사용량 추정 (파일 크기의 배수)
 */
export const MEMORY_MULTIPLIERS = {
  [ResourceType.VIDEO]: 5, // 비디오는 5배
  [ResourceType.AUDIO]: 3, // 오디오는 3배
  [ResourceType.DOCUMENT]: 4, // 문서는 4배
  [ResourceType.FONT]: 2, // 폰트는 2배
  [ResourceType.IMAGE]: 3, // 이미지는 3배
  [ResourceType.ICON]: 2, // 아이콘(SVG)은 2배
  [ResourceType.LOTTIE]: 3, // Lottie JSON은 3배
  [ResourceType.MARKDOWN]: 2, // 마크다운(텍스트)은 2배
  [ResourceType.SPREADSHEET]: 3, // 스프레드시트(파싱)는 3배
} as const;

/**
 * 예상 메모리 사용량 계산
 */
export function estimateMemoryUsage(
  fileSize: number,
  type: ResourceType,
): number {
  const multiplier = MEMORY_MULTIPLIERS[type] || 3;
  return fileSize * multiplier;
}

/**
 * 리소스 제한 검증
 */
export function validateResourceLimits(): void {
  // IMAGE DPR 검증
  if (RESOURCE_LIMITS.IMAGE.MIN_DPR >= RESOURCE_LIMITS.IMAGE.MAX_DPR) {
    throw new Error(
      `DPR 설정 오류: MIN_DPR(${RESOURCE_LIMITS.IMAGE.MIN_DPR})은 MAX_DPR(${RESOURCE_LIMITS.IMAGE.MAX_DPR})보다 작아야 합니다.`,
    );
  }

  // IMAGE Quality 검증
  if (
    RESOURCE_LIMITS.IMAGE.MIN_QUALITY < 1 ||
    RESOURCE_LIMITS.IMAGE.MAX_QUALITY > 100 ||
    RESOURCE_LIMITS.IMAGE.MIN_QUALITY >= RESOURCE_LIMITS.IMAGE.MAX_QUALITY
  ) {
    throw new Error(
      `Quality 설정 오류: 1 <= MIN_QUALITY < MAX_QUALITY <= 100 이어야 합니다.`,
    );
  }

  // 픽셀 제한 검증
  if (RESOURCE_LIMITS.IMAGE.MAX_INPUT_PIXELS <= 0) {
    throw new Error('MAX_INPUT_PIXELS는 양수여야 합니다.');
  }
}

// 애플리케이션 시작 시 검증
validateResourceLimits();

/**
 * 이미지 포맷별 최적화 설정 중앙화
 *
 * Sharp의 포맷별 품질/압축 설정을 관리
 * README 문서와 코드 일관성 보장
 */

export const IMAGE_FORMAT_CONFIG = {
  /**
   * AVIF 설정
   * - 최신 포맷, 최고 압축률, 최신 브라우저 지원
   * - effort=4: 속도와 품질의 균형점 (504 타임아웃 방지)
   */
  AVIF: {
    /** 기본 품질 (80) */
    DEFAULT_QUALITY: 80,

    /** 압축 노력도 (4) - 속도와 품질의 균형 */
    DEFAULT_EFFORT: 4,

    /** 최대 압축 노력도 (6) - 최고 압축, 매우 느림 */
    MAX_EFFORT: 6,

    /** 최소 압축 노력도 (1) - 최소 압축, 매우 빠름 */
    MIN_EFFORT: 1,

    /** 크로마 서브샘플링 */
    CHROMA_SUBSAMPLING: '4:2:0' as const,
  },

  /**
   * WebP 설정
   * - 우수한 압축률, 광범위한 브라우저 지원
   */
  WEBP: {
    /** 기본 품질 (85) */
    DEFAULT_QUALITY: 85,

    /** 압축 노력도 (4) - 속도와 품질의 균형 (대형 이미지 타임아웃 방지) */
    DEFAULT_EFFORT: 4,

    /** Near lossless 모드 비활성화 */
    NEAR_LOSSLESS: false,
  },

  /**
   * Animated WebP 설정
   * - GIF 대체, 60% 이상 용량 절감
   * - 애니메이션 지원, 투명도 지원
   */
  ANIMATED_WEBP: {
    /** 기본 품질 (80) */
    DEFAULT_QUALITY: 80,

    /** 압축 노력도 (4) - 속도와 품질의 균형 (대형 이미지 타임아웃 방지) */
    DEFAULT_EFFORT: 4,

    /** 무한 루프 (0 = 무한) */
    DEFAULT_LOOP: 0,

    /** 최소 FPS (1) */
    MIN_FPS: 1,

    /** 최대 FPS (60) */
    MAX_FPS: 60,
  },

  /**
   * JPEG 설정
   * - 범용 호환성, 가장 널리 지원되는 포맷
   */
  JPEG: {
    /** 기본 품질 (85) */
    DEFAULT_QUALITY: 85,

    /** Progressive JPEG 활성화 (점진적 로딩) */
    PROGRESSIVE: true,

    /** MozJPEG 압축 활성화 (향상된 압축) */
    MOZJPEG: true,
  },

  /**
   * PNG 설정
   * - 무손실 압축, 투명도 지원
   */
  PNG: {
    /** 압축 레벨 (9) - 최대 압축 */
    COMPRESSION_LEVEL: 9,

    /** Progressive PNG 활성화 */
    PROGRESSIVE: true,

    /** 색상 팔레트 최적화 */
    PALETTE: true,
  },

  /**
   * GIF 설정
   * - 애니메이션 지원, 팔레트 기반 압축
   */
  GIF: {
    /** 디더링 강도 (1.0) - 0.0 ~ 1.0 */
    DITHER: 1.0,

    /** 압축 노력도 (7) - 1 ~ 10 */
    EFFORT: 7,

    /** 색상 수 제한 (256) - 2 ~ 256 */
    COLORS: 256,
  },

  /**
   * TIFF 설정
   * - 고품질 아카이빙, 무손실 압축
   */
  TIFF: {
    /** 압축 방식 (lzw) - lzw, deflate, jpeg, none */
    COMPRESSION: 'lzw' as const,

    /** 품질 (80) - JPEG 압축 사용 시에만 적용 */
    QUALITY: 80,

    /** 타일 형식 비활성화 (false) */
    TILE: false,
  },
} as const;

/**
 * 포맷별 품질 설정 검증
 */
export function validateImageFormatConfig(): void {
  // AVIF effort 범위 검증
  const { MIN_EFFORT, DEFAULT_EFFORT, MAX_EFFORT } = IMAGE_FORMAT_CONFIG.AVIF;
  if (
    DEFAULT_EFFORT < MIN_EFFORT ||
    DEFAULT_EFFORT > MAX_EFFORT ||
    MIN_EFFORT >= MAX_EFFORT
  ) {
    throw new Error(
      `AVIF effort 설정 오류: MIN_EFFORT(${MIN_EFFORT}) <= DEFAULT_EFFORT(${DEFAULT_EFFORT}) <= MAX_EFFORT(${MAX_EFFORT}) 이어야 합니다.`,
    );
  }

  // 품질 범위 검증 (1~100)
  const qualities = [
    IMAGE_FORMAT_CONFIG.AVIF.DEFAULT_QUALITY,
    IMAGE_FORMAT_CONFIG.WEBP.DEFAULT_QUALITY,
    IMAGE_FORMAT_CONFIG.JPEG.DEFAULT_QUALITY,
  ];

  for (const quality of qualities) {
    if (quality < 1 || quality > 100) {
      throw new Error(
        `품질 설정 오류: 품질은 1~100 사이여야 합니다. (현재: ${quality})`,
      );
    }
  }

  // PNG 압축 레벨 검증 (0~9)
  const compressionLevel = IMAGE_FORMAT_CONFIG.PNG.COMPRESSION_LEVEL;
  if (compressionLevel < 0 || compressionLevel > 9) {
    throw new Error(
      `PNG 압축 레벨 오류: 0~9 사이여야 합니다. (현재: ${compressionLevel})`,
    );
  }

  // GIF 디더링 검증 (0.0~1.0)
  const dither = IMAGE_FORMAT_CONFIG.GIF.DITHER;
  if (dither < 0.0 || dither > 1.0) {
    throw new Error(
      `GIF 디더링 오류: 0.0~1.0 사이여야 합니다. (현재: ${dither})`,
    );
  }

  // GIF effort 검증 (1~10)
  const gifEffort = IMAGE_FORMAT_CONFIG.GIF.EFFORT;
  if (gifEffort < 1 || gifEffort > 10) {
    throw new Error(
      `GIF effort 오류: 1~10 사이여야 합니다. (현재: ${gifEffort})`,
    );
  }

  // GIF 색상 수 검증 (2~256)
  const colors = IMAGE_FORMAT_CONFIG.GIF.COLORS;
  if (colors < 2 || colors > 256) {
    throw new Error(
      `GIF 색상 수 오류: 2~256 사이여야 합니다. (현재: ${colors})`,
    );
  }

  // TIFF 품질 검증 (1~100)
  const tiffQuality = IMAGE_FORMAT_CONFIG.TIFF.QUALITY;
  if (tiffQuality < 1 || tiffQuality > 100) {
    throw new Error(
      `TIFF 품질 오류: 1~100 사이여야 합니다. (현재: ${tiffQuality})`,
    );
  }
}

// 애플리케이션 시작 시 검증
validateImageFormatConfig();

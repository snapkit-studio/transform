/**
 * CDN에서 처리하는 리소스 타입
 */
export enum ResourceType {
  IMAGE = 'image',
  VIDEO = 'video',
  AUDIO = 'audio',
  DOCUMENT = 'document',
  FONT = 'font',
  LOTTIE = 'lottie',
  SPREADSHEET = 'spreadsheet',
  MODEL = 'model', // 3D 모델 파일
}

/**
 * 리소스 타입별 완전 지원 포맷
 * 이 포맷들은 변환 및 최적화가 완전히 가능합니다
 */
export const FULLY_SUPPORTED_FORMATS: Record<ResourceType, string[]> = {
  [ResourceType.IMAGE]: [
    'jpg',
    'jpeg',
    'png',
    'webp',
    'avif',
    'gif',
    'tiff',
    'tif',
  ],
  [ResourceType.VIDEO]: ['mp4', 'webm', 'avi', 'mov', 'mkv', 'flv'],
  [ResourceType.AUDIO]: ['mp3', 'wav', 'aac', 'ogg', 'flac', 'm4a'],
  [ResourceType.DOCUMENT]: ['pdf'], // PDF만 실제 처리 가능
  [ResourceType.FONT]: ['woff', 'woff2', 'ttf', 'otf'], // 서브셋팅과 함께 사용 시
  [ResourceType.LOTTIE]: ['lottie', 'json'], // Lottie JSON 파일
  [ResourceType.SPREADSHEET]: ['csv', 'xlsx', 'xls'], // CSV 및 Excel 파일
  [ResourceType.MODEL]: ['glb', 'gltf', 'obj', 'fbx', 'usdz'], // 3D 모델 파일
};

/**
 * 인식만 가능한 포맷 (변환 불가)
 * MIME 타입 매핑은 되어 있지만 실제 변환은 지원하지 않습니다
 */
export const RECOGNIZED_ONLY_FORMATS: Record<ResourceType, string[]> = {
  [ResourceType.IMAGE]: ['svg', 'bmp', 'ico'], // Sharp가 처리 못함
  [ResourceType.VIDEO]: ['wmv', 'm4v'], // MIME 타입만 정의됨
  [ResourceType.AUDIO]: ['wma', 'opus'], // MIME 타입만 정의됨
  [ResourceType.DOCUMENT]: ['doc', 'docx', 'ppt', 'pptx', 'txt'], // Office 문서 미지원
  [ResourceType.FONT]: [], // eot는 auto로 처리되어 woff2로 변환됨
  [ResourceType.LOTTIE]: [], // 모든 Lottie 포맷 완전 지원
  [ResourceType.SPREADSHEET]: [], // 모든 스프레드시트 포맷 완전 지원
  [ResourceType.MODEL]: [], // 모든 3D 모델 포맷 완전 지원
};

/**
 * 파일 확장자와 리소스 타입 매핑
 *
 * 주석 범례:
 * - (주석 없음) = 완전 지원 (변환 가능)
 * - ⚠️ = 인식만 가능 (변환 불가)
 */
export const EXTENSION_TO_RESOURCE_TYPE: Record<string, ResourceType> = {
  // Image formats
  jpg: ResourceType.IMAGE,
  jpeg: ResourceType.IMAGE,
  png: ResourceType.IMAGE,
  gif: ResourceType.IMAGE,
  webp: ResourceType.IMAGE,
  avif: ResourceType.IMAGE,
  svg: ResourceType.IMAGE, // ⚠️ 인식만 가능 (Sharp 처리 불가)
  bmp: ResourceType.IMAGE, // ⚠️ 인식만 가능 (변환 미지원)
  tiff: ResourceType.IMAGE,
  ico: ResourceType.IMAGE, // ⚠️ 인식만 가능 (변환 미지원)

  // Video formats
  mp4: ResourceType.VIDEO,
  webm: ResourceType.VIDEO,
  avi: ResourceType.VIDEO,
  mov: ResourceType.VIDEO,
  mkv: ResourceType.VIDEO,
  flv: ResourceType.VIDEO,
  wmv: ResourceType.VIDEO, // ⚠️ 인식만 가능 (변환 미지원)
  m4v: ResourceType.VIDEO, // ⚠️ 인식만 가능 (변환 미지원)

  // Audio formats
  mp3: ResourceType.AUDIO,
  wav: ResourceType.AUDIO,
  ogg: ResourceType.AUDIO,
  aac: ResourceType.AUDIO,
  flac: ResourceType.AUDIO,
  m4a: ResourceType.AUDIO,
  wma: ResourceType.AUDIO, // ⚠️ 인식만 가능 (변환 미지원)
  opus: ResourceType.AUDIO, // ⚠️ 인식만 가능 (변환 미지원)

  // Document formats
  pdf: ResourceType.DOCUMENT,
  doc: ResourceType.DOCUMENT, // ⚠️ 인식만 가능 (Office 문서 미지원)
  docx: ResourceType.DOCUMENT, // ⚠️ 인식만 가능 (Office 문서 미지원)
  ppt: ResourceType.DOCUMENT, // ⚠️ 인식만 가능 (Office 문서 미지원)
  pptx: ResourceType.DOCUMENT, // ⚠️ 인식만 가능 (Office 문서 미지원)
  txt: ResourceType.DOCUMENT, // ⚠️ 인식만 가능 (텍스트 변환 미지원)

  // Spreadsheet formats
  csv: ResourceType.SPREADSHEET,
  xls: ResourceType.SPREADSHEET,
  xlsx: ResourceType.SPREADSHEET,

  // Font formats
  woff: ResourceType.FONT,
  woff2: ResourceType.FONT,
  ttf: ResourceType.FONT,
  otf: ResourceType.FONT,
  eot: ResourceType.FONT, // auto로 처리되어 woff2로 변환됨

  // Lottie formats
  lottie: ResourceType.LOTTIE,
  json: ResourceType.LOTTIE, // ⚠️ .json 파일은 Lottie로 간주됨
};

/**
 * 리소스 타입별 MIME 타입 매핑
 */
export const RESOURCE_MIME_TYPES: Record<
  ResourceType,
  Record<string, string>
> = {
  [ResourceType.IMAGE]: {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    avif: 'image/avif',
    svg: 'image/svg+xml',
    bmp: 'image/bmp',
    tiff: 'image/tiff',
    ico: 'image/x-icon',
  },
  [ResourceType.VIDEO]: {
    mp4: 'video/mp4',
    webm: 'video/webm',
    avi: 'video/x-msvideo',
    mov: 'video/quicktime',
    mkv: 'video/x-matroska',
    flv: 'video/x-flv',
    wmv: 'video/x-ms-wmv',
    m4v: 'video/x-m4v',
  },
  [ResourceType.AUDIO]: {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    aac: 'audio/aac',
    flac: 'audio/flac',
    m4a: 'audio/mp4',
    wma: 'audio/x-ms-wma',
    opus: 'audio/opus',
  },
  [ResourceType.DOCUMENT]: {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    txt: 'text/plain',
  },
  [ResourceType.SPREADSHEET]: {
    csv: 'text/csv',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  [ResourceType.FONT]: {
    woff: 'font/woff',
    woff2: 'font/woff2',
    ttf: 'font/ttf',
    otf: 'font/otf',
    eot: 'application/vnd.ms-fontobject',
  },
  [ResourceType.LOTTIE]: {
    lottie: 'application/json',
    json: 'application/json',
  },
  [ResourceType.MODEL]: {
    glb: 'model/gltf-binary',
    gltf: 'model/gltf+json',
    obj: 'model/obj',
    fbx: 'application/octet-stream',
    usdz: 'model/vnd.usdz+zip',
  },
};

/**
 * 파일 확장자에서 리소스 타입 추출
 */
export function getResourceTypeFromExtension(
  extension: string,
): ResourceType | null {
  const normalized = extension.toLowerCase().replace(/^\./, '');
  return EXTENSION_TO_RESOURCE_TYPE[normalized] || null;
}

/**
 * 파일 경로에서 확장자 추출
 */
export function getExtensionFromPath(path: string): string | null {
  const match = path.match(/\.([^.]+)$/);
  return match ? match[1].toLowerCase() : null;
}

/**
 * MIME 타입 조회
 */
export function getMimeType(
  resourceType: ResourceType,
  format: string,
): string {
  const normalized = format.toLowerCase().replace(/^\./, '');
  return (
    RESOURCE_MIME_TYPES[resourceType]?.[normalized] ||
    'application/octet-stream'
  );
}

/**
 * MIME 타입에서 resourceType 추출
 *
 * @param mimeType - MIME 타입 (예: 'image/jpeg', 'video/mp4')
 * @returns ResourceType 또는 null
 *
 * @example
 * getResourceTypeFromMimeType('image/jpeg') // 'image'
 * getResourceTypeFromMimeType('video/mp4') // 'video'
 * getResourceTypeFromMimeType('application/pdf') // 'document'
 */
export function getResourceTypeFromMimeType(
  mimeType: string,
): ResourceType | null {
  if (!mimeType) return null;

  const normalized = mimeType.toLowerCase();

  // 각 ResourceType의 MIME 타입 매핑을 검색
  for (const [resourceType, mimeTypes] of Object.entries(RESOURCE_MIME_TYPES)) {
    for (const mime of Object.values(mimeTypes)) {
      if (mime === normalized) {
        return resourceType as ResourceType;
      }
    }
  }

  // MIME 타입의 주요 부분으로 추론 (예: 'image/*' → 'image')
  const mainType = normalized.split('/')[0];
  switch (mainType) {
    case 'image':
      return ResourceType.IMAGE;
    case 'video':
      return ResourceType.VIDEO;
    case 'audio':
      return ResourceType.AUDIO;
    case 'application':
      // PDF, Office 문서 등
      if (normalized.includes('pdf')) return ResourceType.DOCUMENT;
      if (normalized.includes('json')) return ResourceType.LOTTIE;
      if (
        normalized.includes('word') ||
        normalized.includes('powerpoint') ||
        normalized.includes('msword')
      )
        return ResourceType.DOCUMENT;
      if (normalized.includes('excel') || normalized.includes('spreadsheet'))
        return ResourceType.SPREADSHEET;
      break;
    case 'text':
      if (normalized.includes('csv')) return ResourceType.SPREADSHEET;
      break;
    case 'font':
      return ResourceType.FONT;
  }

  return null;
}

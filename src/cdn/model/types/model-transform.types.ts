import { BaseTransformQuery, BaseTransformResult } from '@/common/transform';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ModelTransformQuery extends BaseTransformQuery {}

/**
 * 3D 모델 변환 파라미터
 *
 * 지원 포맷:
 * - GLB/GLTF (glTF 2.0): 웹 표준 3D 포맷
 * - OBJ/MTL: 범용 3D 포맷
 *
 * 구현 상태 범례:
 * - ✅ IMPLEMENTED: 완전히 구현됨
 * - 🚧 PLANNED: 구현 예정
 *
 * @remarks
 * 현재 GLB/GLTF 포맷을 중심으로 구현됩니다.
 * OBJ/MTL은 GLTF로 변환 후 처리됩니다.
 */
export interface ModelTransformParams {
  // ===== 포맷 변환 (Phase 3) =====
  /** ✅ IMPLEMENTED - 출력 포맷 (gltf, glb, obj, usdz, auto) */
  format?: 'gltf' | 'glb' | 'obj' | 'usdz' | 'auto';

  // ===== 모델 최적화 (Phase 3) =====
  /** ✅ IMPLEMENTED - 메쉬 최적화 활성화 (폴리곤 감소, 버텍스 병합) */
  optimize?: boolean;

  /** ✅ IMPLEMENTED - Draco 압축 활성화 (GLTF/GLB에만 적용) */
  compress?: boolean;

  /** ✅ IMPLEMENTED - 압축 품질 (1-100, 높을수록 고품질) */
  quality?: number;

  /** ✅ IMPLEMENTED - 폴리곤 감소율 (0.0-1.0, 1.0 = 원본 유지) */
  decimation?: number;

  // ===== 텍스처 최적화 (Phase 3) =====
  /** ✅ IMPLEMENTED - 텍스처 리사이징 (최대 너비/높이 픽셀) */
  textureSize?: number;

  /** ✅ IMPLEMENTED - 텍스처 포맷 (png, jpg, webp 지원, basis/ktx2는 향후 추가) */
  textureFormat?: 'png' | 'jpg' | 'webp' | 'basis' | 'ktx2';

  /** ✅ IMPLEMENTED - 텍스처 압축 품질 (1-100) */
  textureQuality?: number;

  // ===== 썸네일 생성 =====
  /** 🚧 PLANNED - 썸네일 생성 (headless-gl/puppeteer 필요, 현재 미구현) */
  thumbnail?: boolean | number;

  /** 🚧 PLANNED - 카메라 앵글 (headless-gl/puppeteer 필요) */
  cameraAngle?: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'iso';

  /** 🚧 PLANNED - 썸네일 배경색 (headless-gl/puppeteer 필요) */
  backgroundColor?: string;

  // ===== 변환 옵션 =====
  /** 🚧 PLANNED - 스케일 조정 배율 */
  scale?: number;

  /** 🚧 PLANNED - 모델을 원점 중심으로 정렬 */
  center?: boolean;

  /** 🚧 PLANNED - 애니메이션 포함 여부 */
  animations?: boolean;

  /** 🚧 PLANNED - 머티리얼만 추출 (MTL 파일) */
  materialsOnly?: boolean;
}

export interface ModelTransformResult extends BaseTransformResult {
  /** 썸네일 버퍼 (thumbnail 옵션 사용 시) */
  thumbnailBuffer?: Buffer;
  /** 썸네일 Content-Type */
  thumbnailContentType?: string;
}

/**
 * 3D 모델 변환 파라미터가 있는지 확인
 * @param params 변환 파라미터
 * @returns 변환 파라미터가 있으면 true
 */
export function hasModelTransform(params: ModelTransformParams): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== false,
  );
}

/**
 * 지원하는 3D 모델 포맷인지 확인
 */
export function isSupportedModelFormat(format: string): boolean {
  const supportedFormats = ['gltf', 'glb', 'obj', 'mtl'];
  return supportedFormats.includes(format.toLowerCase());
}

/**
 * 3D 모델 MIME 타입 매핑
 */
export const MODEL_MIME_TYPES: Record<string, string> = {
  gltf: 'model/gltf+json',
  glb: 'model/gltf-binary',
  obj: 'model/obj',
  mtl: 'model/mtl',
  usdz: 'model/vnd.usdz+zip',
} as const;

/**
 * 포맷에서 MIME 타입 가져오기
 */
export function getModelMimeType(format: string): string {
  return MODEL_MIME_TYPES[format.toLowerCase()] || 'application/octet-stream';
}

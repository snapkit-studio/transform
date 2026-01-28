import { ResourceType } from '@/common/types/cdn.types';

/**
 * 프로덕션 환경에서 변환이 허용되는 리소스 타입
 *
 * 현재는 IMAGE 타입만 프로덕션 환경에서 변환을 허용합니다.
 * 나머지 타입(AUDIO, VIDEO, DOCUMENT 등)은 원본 그대로 전달됩니다.
 */
const PRODUCTION_TRANSFORMABLE_TYPES: ResourceType[] = [ResourceType.IMAGE];

/**
 * 현재 환경이 프로덕션인지 확인
 *
 * @returns 프로덕션 환경 여부
 */
export function isProduction(): boolean {
  return process.env.ENVIRONMENT === 'production';
}

/**
 * 주어진 리소스 타입이 현재 환경에서 변환 가능한지 확인
 *
 * @param resourceType - 리소스 타입
 * @returns 변환 가능 여부
 *
 * 규칙:
 * - 개발 환경: 모든 타입 변환 가능
 * - 프로덕션: IMAGE 타입만 변환 가능, 나머지는 원본 반환
 */
export function isTransformableInCurrentEnv(
  resourceType: ResourceType,
): boolean {
  if (!isProduction()) {
    return true; // 개발 환경: 모든 타입 변환 가능
  }

  // 프로덕션: IMAGE 타입만 변환
  return PRODUCTION_TRANSFORMABLE_TYPES.includes(resourceType);
}

/**
 * 원본 반환 사유 결정
 *
 * @returns 원본 반환 사유 문자열
 */
export function getOriginalReturnReason(): string {
  return isProduction()
    ? 'production-non-image-type'
    : 'development-passthrough';
}

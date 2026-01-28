import { PerformanceThreshold, ResourceType } from '../types/benchmark.types';

/**
 * 리소스별 성능 임계값 설정
 *
 * t3a.medium EC2 인스턴스 기준 (2 vCPU, 4GB RAM)
 * CloudFront 타임아웃 30초를 고려한 목표 시간 설정
 */

/**
 * 이미지 성능 임계값
 */
export const IMAGE_THRESHOLDS: PerformanceThreshold[] = [
  {
    resourceType: ResourceType.IMAGE,
    sizeRange: { min: 0, max: 100 * 1024 }, // ~100KB
    maxTime: 100, // 100ms
    minThroughput: 10, // ops/sec
    maxMemory: 50 * 1024 * 1024, // 50MB
  },
  {
    resourceType: ResourceType.IMAGE,
    sizeRange: { min: 100 * 1024, max: 1024 * 1024 }, // 100KB ~ 1MB
    maxTime: 200, // 200ms
    minThroughput: 5, // ops/sec
    maxMemory: 100 * 1024 * 1024, // 100MB
  },
  {
    resourceType: ResourceType.IMAGE,
    sizeRange: { min: 1024 * 1024, max: 10 * 1024 * 1024 }, // 1MB ~ 10MB
    maxTime: 1000, // 1s
    minThroughput: 1, // ops/sec
    maxMemory: 200 * 1024 * 1024, // 200MB
  },
  {
    resourceType: ResourceType.IMAGE,
    sizeRange: { min: 10 * 1024 * 1024, max: 50 * 1024 * 1024 }, // 10MB ~ 50MB
    maxTime: 5000, // 5s
    minThroughput: 0.2, // ops/sec
    maxMemory: 500 * 1024 * 1024, // 500MB
  },
];

/**
 * 비디오 성능 임계값
 */
export const VIDEO_THRESHOLDS: PerformanceThreshold[] = [
  {
    resourceType: ResourceType.VIDEO,
    sizeRange: { min: 0, max: 10 * 1024 * 1024 }, // ~10MB
    maxTime: 5000, // 5s
    minThroughput: 0.2, // ops/sec
    maxMemory: 200 * 1024 * 1024, // 200MB
  },
  {
    resourceType: ResourceType.VIDEO,
    sizeRange: { min: 10 * 1024 * 1024, max: 50 * 1024 * 1024 }, // 10MB ~ 50MB
    maxTime: 15000, // 15s
    minThroughput: 0.067, // ops/sec
    maxMemory: 500 * 1024 * 1024, // 500MB
  },
  {
    resourceType: ResourceType.VIDEO,
    sizeRange: { min: 50 * 1024 * 1024, max: 100 * 1024 * 1024 }, // 50MB ~ 100MB
    maxTime: 30000, // 30s
    minThroughput: 0.033, // ops/sec
    maxMemory: 1024 * 1024 * 1024, // 1GB
  },
];

/**
 * 오디오 성능 임계값
 */
export const AUDIO_THRESHOLDS: PerformanceThreshold[] = [
  {
    resourceType: ResourceType.AUDIO,
    sizeRange: { min: 0, max: 1024 * 1024 }, // ~1MB
    maxTime: 500, // 500ms
    minThroughput: 2, // ops/sec
    maxMemory: 50 * 1024 * 1024, // 50MB
  },
  {
    resourceType: ResourceType.AUDIO,
    sizeRange: { min: 1024 * 1024, max: 10 * 1024 * 1024 }, // 1MB ~ 10MB
    maxTime: 2000, // 2s
    minThroughput: 0.5, // ops/sec
    maxMemory: 100 * 1024 * 1024, // 100MB
  },
  {
    resourceType: ResourceType.AUDIO,
    sizeRange: { min: 10 * 1024 * 1024, max: 50 * 1024 * 1024 }, // 10MB ~ 50MB
    maxTime: 10000, // 10s
    minThroughput: 0.1, // ops/sec
    maxMemory: 200 * 1024 * 1024, // 200MB
  },
];

/**
 * 문서 성능 임계값
 */
export const DOCUMENT_THRESHOLDS: PerformanceThreshold[] = [
  {
    resourceType: ResourceType.DOCUMENT,
    sizeRange: { min: 0, max: 1024 * 1024 }, // ~1MB (1~5페이지)
    maxTime: 2000, // 2s
    minThroughput: 0.5, // ops/sec
    maxMemory: 100 * 1024 * 1024, // 100MB
  },
  {
    resourceType: ResourceType.DOCUMENT,
    sizeRange: { min: 1024 * 1024, max: 10 * 1024 * 1024 }, // 1MB ~ 10MB (5~10페이지)
    maxTime: 5000, // 5s
    minThroughput: 0.2, // ops/sec
    maxMemory: 200 * 1024 * 1024, // 200MB
  },
  {
    resourceType: ResourceType.DOCUMENT,
    sizeRange: { min: 10 * 1024 * 1024, max: 20 * 1024 * 1024 }, // 10MB ~ 20MB (50페이지)
    maxTime: 15000, // 15s
    minThroughput: 0.067, // ops/sec
    maxMemory: 500 * 1024 * 1024, // 500MB
  },
];

/**
 * 폰트 성능 임계값
 */
export const FONT_THRESHOLDS: PerformanceThreshold[] = [
  {
    resourceType: ResourceType.FONT,
    sizeRange: { min: 0, max: 1024 * 1024 }, // ~1MB
    maxTime: 500, // 500ms
    minThroughput: 2, // ops/sec
    maxMemory: 50 * 1024 * 1024, // 50MB
  },
  {
    resourceType: ResourceType.FONT,
    sizeRange: { min: 1024 * 1024, max: 5 * 1024 * 1024 }, // 1MB ~ 5MB
    maxTime: 1000, // 1s
    minThroughput: 1, // ops/sec
    maxMemory: 100 * 1024 * 1024, // 100MB
  },
  {
    resourceType: ResourceType.FONT,
    sizeRange: { min: 5 * 1024 * 1024, max: 10 * 1024 * 1024 }, // 5MB ~ 10MB
    maxTime: 2000, // 2s
    minThroughput: 0.5, // ops/sec
    maxMemory: 200 * 1024 * 1024, // 200MB
  },
];

/**
 * 리소스 타입별 임계값 매핑
 */
export const THRESHOLDS_MAP: Record<ResourceType, PerformanceThreshold[]> = {
  [ResourceType.IMAGE]: IMAGE_THRESHOLDS,
  [ResourceType.VIDEO]: VIDEO_THRESHOLDS,
  [ResourceType.AUDIO]: AUDIO_THRESHOLDS,
  [ResourceType.DOCUMENT]: DOCUMENT_THRESHOLDS,
  [ResourceType.FONT]: FONT_THRESHOLDS,
};

/**
 * 파일 크기에 맞는 임계값 찾기
 */
export function getThresholdForSize(
  resourceType: ResourceType,
  fileSize: number,
): PerformanceThreshold | undefined {
  const thresholds = THRESHOLDS_MAP[resourceType];
  return thresholds.find(
    (t) => fileSize >= t.sizeRange.min && fileSize <= t.sizeRange.max,
  );
}

/**
 * 모든 임계값 가져오기
 */
export function getAllThresholds(): PerformanceThreshold[] {
  return Object.values(THRESHOLDS_MAP).flat();
}

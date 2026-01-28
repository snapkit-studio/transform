import * as path from 'path';
import { ResourceSample, ResourceType } from '../types/benchmark.types';

/**
 * 리소스별 샘플 파일 정의
 *
 * 각 리소스 타입별로 다양한 크기의 샘플 파일을 정의
 * 실제 파일은 utils/sample-generator.ts로 생성
 */

const FIXTURES_DIR = path.join(__dirname, '../fixtures');

/**
 * 이미지 샘플
 */
export const IMAGE_SAMPLES: ResourceSample[] = [
  {
    name: 'tiny-image',
    path: path.join(FIXTURES_DIR, 'images/10kb.jpg'),
    size: 10 * 1024, // 10KB
    description: '작은 섬네일 이미지',
  },
  {
    name: 'small-image',
    path: path.join(FIXTURES_DIR, 'images/100kb.jpg'),
    size: 100 * 1024, // 100KB
    description: '일반 웹 이미지',
  },
  {
    name: 'medium-image',
    path: path.join(FIXTURES_DIR, 'images/1mb.jpg'),
    size: 1024 * 1024, // 1MB
    description: '고해상도 이미지',
  },
  {
    name: 'large-image',
    path: path.join(FIXTURES_DIR, 'images/10mb.jpg'),
    size: 10 * 1024 * 1024, // 10MB
    description: '매우 큰 이미지',
  },
  {
    name: 'xlarge-image',
    path: path.join(FIXTURES_DIR, 'images/50mb.jpg'),
    size: 50 * 1024 * 1024, // 50MB
    description: '최대 크기 이미지',
  },
];

/**
 * 비디오 샘플
 */
export const VIDEO_SAMPLES: ResourceSample[] = [
  {
    name: 'tiny-video',
    path: path.join(FIXTURES_DIR, 'videos/1mb.mp4'),
    size: 1024 * 1024, // 1MB
    description: '짧은 클립',
  },
  {
    name: 'small-video',
    path: path.join(FIXTURES_DIR, 'videos/10mb.mp4'),
    size: 10 * 1024 * 1024, // 10MB
    description: '짧은 동영상',
  },
  {
    name: 'medium-video',
    path: path.join(FIXTURES_DIR, 'videos/50mb.mp4'),
    size: 50 * 1024 * 1024, // 50MB
    description: '중간 길이 동영상',
  },
  {
    name: 'large-video',
    path: path.join(FIXTURES_DIR, 'videos/100mb.mp4'),
    size: 100 * 1024 * 1024, // 100MB
    description: '일반 동영상',
  },
];

/**
 * 오디오 샘플
 */
export const AUDIO_SAMPLES: ResourceSample[] = [
  {
    name: 'tiny-audio',
    path: path.join(FIXTURES_DIR, 'audios/100kb.mp3'),
    size: 100 * 1024, // 100KB
    description: '짧은 오디오',
  },
  {
    name: 'small-audio',
    path: path.join(FIXTURES_DIR, 'audios/1mb.mp3'),
    size: 1024 * 1024, // 1MB
    description: '일반 오디오',
  },
  {
    name: 'medium-audio',
    path: path.join(FIXTURES_DIR, 'audios/10mb.mp3'),
    size: 10 * 1024 * 1024, // 10MB
    description: '긴 오디오',
  },
  {
    name: 'large-audio',
    path: path.join(FIXTURES_DIR, 'audios/50mb.mp3'),
    size: 50 * 1024 * 1024, // 50MB
    description: '최대 크기 오디오',
  },
];

/**
 * 문서 샘플
 */
export const DOCUMENT_SAMPLES: ResourceSample[] = [
  {
    name: 'single-page',
    path: path.join(FIXTURES_DIR, 'documents/1page.pdf'),
    size: 100 * 1024, // 100KB
    description: '1페이지 문서',
  },
  {
    name: 'few-pages',
    path: path.join(FIXTURES_DIR, 'documents/5pages.pdf'),
    size: 1024 * 1024, // 1MB
    description: '5페이지 문서',
  },
  {
    name: 'medium-doc',
    path: path.join(FIXTURES_DIR, 'documents/10pages.pdf'),
    size: 10 * 1024 * 1024, // 10MB
    description: '10페이지 문서',
  },
  {
    name: 'large-doc',
    path: path.join(FIXTURES_DIR, 'documents/50pages.pdf'),
    size: 20 * 1024 * 1024, // 20MB
    description: '50페이지 문서',
  },
];

/**
 * 폰트 샘플
 */
export const FONT_SAMPLES: ResourceSample[] = [
  {
    name: 'small-font',
    path: path.join(FIXTURES_DIR, 'fonts/100kb.ttf'),
    size: 100 * 1024, // 100KB
    description: '작은 폰트',
  },
  {
    name: 'medium-font',
    path: path.join(FIXTURES_DIR, 'fonts/1mb.ttf'),
    size: 1024 * 1024, // 1MB
    description: '일반 폰트',
  },
  {
    name: 'large-font',
    path: path.join(FIXTURES_DIR, 'fonts/5mb.ttf'),
    size: 5 * 1024 * 1024, // 5MB
    description: '큰 폰트',
  },
  {
    name: 'xlarge-font',
    path: path.join(FIXTURES_DIR, 'fonts/10mb.ttf'),
    size: 10 * 1024 * 1024, // 10MB
    description: '최대 크기 폰트',
  },
];

/**
 * 리소스 타입별 샘플 매핑
 */
export const RESOURCE_SAMPLES_MAP: Record<ResourceType, ResourceSample[]> = {
  [ResourceType.IMAGE]: IMAGE_SAMPLES,
  [ResourceType.VIDEO]: VIDEO_SAMPLES,
  [ResourceType.AUDIO]: AUDIO_SAMPLES,
  [ResourceType.DOCUMENT]: DOCUMENT_SAMPLES,
  [ResourceType.FONT]: FONT_SAMPLES,
};

/**
 * 리소스 타입별 샘플 가져오기
 */
export function getSamplesForResource(
  resourceType: ResourceType,
): ResourceSample[] {
  return RESOURCE_SAMPLES_MAP[resourceType] || [];
}

/**
 * 모든 샘플 가져오기
 */
export function getAllSamples(): ResourceSample[] {
  return Object.values(RESOURCE_SAMPLES_MAP).flat();
}

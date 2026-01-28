/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-argument */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { Document, NodeIO } from '@gltf-transform/core';
import {
  dedup,
  draco,
  prune,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
// import obj2gltf from 'obj2gltf'; // CommonJS 모듈이므로 동적 import 사용

export interface ModelLoadOptions {
  format: 'gltf' | 'glb' | 'obj' | 'mtl';
}

export interface ModelConvertOptions {
  from: 'gltf' | 'glb' | 'obj';
  to: 'gltf' | 'glb' | 'obj' | 'usdz';
}

export interface ModelOptimizeOptions {
  compress?: boolean; // Draco 압축
  quality?: number; // 압축 품질 (1-100)
  decimation?: number; // 폴리곤 감소율 (0.0-1.0)
  textureSize?: number; // 텍스처 최대 크기
  textureQuality?: number; // 텍스처 품질 (1-100)
  textureFormat?: 'png' | 'jpg' | 'webp';
}

export interface ModelThumbnailOptions {
  width: number;
  height?: number;
  cameraAngle?: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'iso';
  backgroundColor?: string;
}

/**
 * 3D 모델 로드
 * @param buffer 모델 파일 버퍼
 * @param options 로드 옵션
 * @returns THREE.Object3D 또는 GLTF Document
 */
export async function loadModel(
  buffer: Buffer,
  options: ModelLoadOptions,
): Promise<any> {
  const { format } = options;

  if (format === 'gltf' || format === 'glb') {
    return loadGLTFModel(buffer);
  }

  if (format === 'obj') {
    return loadOBJModel(buffer);
  }

  throw new Error(`Unsupported model format: ${format}`);
}

/**
 * GLTF/GLB 모델 로드
 */
async function loadGLTFModel(buffer: Buffer): Promise<any> {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader() as any;
    const arrayBuffer = buffer.buffer.slice(
      buffer.byteOffset,
      buffer.byteOffset + buffer.byteLength,
    );

    loader.parse(
      arrayBuffer,
      '',
      (gltf: any) => {
        resolve(gltf.scene);
      },
      (error: any) => {
        reject(new Error(`Failed to load GLTF model: ${error}`));
      },
    );
  });
}

/**
 * OBJ 모델 로드
 */
async function loadOBJModel(buffer: Buffer): Promise<any> {
  return new Promise((resolve, reject) => {
    const loader = new OBJLoader() as any;
    const text = buffer.toString('utf-8');

    try {
      const object = loader.parse(text);
      resolve(object);
    } catch (error) {
      reject(new Error(`Failed to load OBJ model: ${error}`));
    }
  });
}

/**
 * 3D 모델 포맷 변환
 * @param inputBuffer 입력 모델 버퍼
 * @param options 변환 옵션
 * @returns 변환된 모델 버퍼
 */
export async function convertModelFormat(
  inputBuffer: Buffer,
  options: ModelConvertOptions,
): Promise<Buffer> {
  const { from, to } = options;

  // OBJ → GLTF/GLB 변환
  if (from === 'obj' && (to === 'gltf' || to === 'glb')) {
    return convertOBJtoGLTF(inputBuffer, to === 'glb');
  }

  // GLTF ↔ GLB 변환
  if ((from === 'gltf' && to === 'glb') || (from === 'glb' && to === 'gltf')) {
    return convertGLTFFormat(inputBuffer, from === 'glb', to === 'glb');
  }

  // 동일 포맷이면 그대로 반환
  if (from === to) {
    return inputBuffer;
  }

  throw new Error(`Unsupported conversion: ${from} → ${to}`);
}

/**
 * OBJ를 GLTF/GLB로 변환
 */
async function convertOBJtoGLTF(
  objBuffer: Buffer,
  toBinary: boolean,
): Promise<Buffer> {
  // obj2gltf는 CommonJS 모듈이므로 동적 import 사용
  const obj2gltf = (await import('obj2gltf')).default;

  const objText = objBuffer.toString('utf-8');
  const gltf = await obj2gltf(objText, {
    binary: toBinary,
  });

  return Buffer.from(gltf);
}

/**
 * GLTF와 GLB 간 변환
 */
async function convertGLTFFormat(
  buffer: Buffer,
  fromBinary: boolean,
  toBinary: boolean,
): Promise<Buffer> {
  const io = new NodeIO();

  // 입력 파일 파싱
  const document = fromBinary
    ? await io.readBinary(new Uint8Array(buffer))
    : await io.readJSON(JSON.parse(buffer.toString('utf-8')));

  // 출력 파일 생성
  const output = toBinary
    ? await io.writeBinary(document)
    : Buffer.from(JSON.stringify(await io.writeJSON(document)));

  return Buffer.from(output);
}

/**
 * 3D 모델 최적화
 * @param buffer 모델 버퍼 (GLTF/GLB만 지원)
 * @param options 최적화 옵션
 * @returns 최적화된 모델 버퍼
 */
export async function optimizeModel(
  buffer: Buffer,
  options: ModelOptimizeOptions,
): Promise<Buffer> {
  const io = new NodeIO();
  const document = await io.readBinary(new Uint8Array(buffer));

  // 기본 최적화 적용
  await document.transform(
    // 중복 제거
    dedup(),
    // 정점 병합
    weld(),
    // 미사용 노드 제거
    prune(),
  );

  // Draco 압축 (선택적)
  if (options.compress) {
    await document.transform(
      draco({
        quantizePosition: options.quality ? 14 - options.quality / 10 : 14,
        quantizeNormal: options.quality ? 10 - options.quality / 15 : 10,
        quantizeTexcoord: options.quality ? 12 - options.quality / 12 : 12,
      }),
    );
  }

  // 텍스처 압축 (선택적)
  if (options.textureSize || options.textureQuality) {
    // gltf-transform은 'jpeg'를 사용하므로 'jpg'를 'jpeg'로 변환
    const targetFormat =
      options.textureFormat === 'jpg'
        ? 'jpeg'
        : options.textureFormat || 'webp';

    await document.transform(
      textureCompress({
        targetFormat: targetFormat,
        resize: options.textureSize
          ? [options.textureSize, options.textureSize]
          : undefined,
        quality: options.textureQuality ? options.textureQuality / 100 : 0.9,
      }),
    );
  }

  // 최적화된 모델 출력
  const optimized = await io.writeBinary(document);
  return Buffer.from(optimized);
}

/**
 * 3D 모델 썸네일 생성
 * @param _buffer 모델 버퍼
 * @param _options 썸네일 옵션
 * @returns 썸네일 이미지 버퍼 (PNG)
 *
 * @remarks
 * Node.js 환경에서 Three.js 렌더링을 위해서는
 * headless-gl 또는 다른 오프스크린 렌더링 솔루션이 필요합니다.
 * 현재는 기본 구조만 제공하며, 실제 구현은 향후 추가 예정입니다.
 */
export function generateModelThumbnail(
  _buffer: Buffer,
  _options: ModelThumbnailOptions,
): Promise<Buffer> {
  // TODO: headless-gl 또는 puppeteer를 사용한 오프스크린 렌더링 구현
  throw new Error('Thumbnail generation is not yet implemented');
}

/**
 * 모델 바운딩 박스 계산
 */
export function calculateBoundingBox(object: any): any {
  const box = new (THREE as any).Box3().setFromObject(object);
  return box.isEmpty() ? null : box;
}

/**
 * 모델을 중심으로 이동
 */
export function centerModel(object: any): void {
  const box = calculateBoundingBox(object);
  if (!box) return;

  const center = box.getCenter(new (THREE as any).Vector3());
  object.position.sub(center);
}

/**
 * 모델 스케일 조정
 */
export function scaleModel(object: any, scale: number): void {
  object.scale.set(scale, scale, scale);
}

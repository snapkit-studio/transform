import { spawn } from 'child_process';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { Readable } from 'stream';

/**
 * FFmpeg 유틸리티
 * 비디오/오디오 처리를 위한 FFmpeg 래퍼
 */

export interface FFmpegOptions {
  input: Buffer;
  outputFormat: string;
  args: string[];
}

export interface FFmpegResult {
  buffer: Buffer;
  format: string;
}

export interface FFmpegStreamOptions {
  /** 입력 데이터 (Buffer 또는 Readable 스트림) */
  input: Buffer | Readable;
  /** 출력 포맷 (mp4, webm, webp) */
  outputFormat: string;
  /** FFmpeg 인코딩 인자 */
  args: string[];
  /** Content-Type */
  contentType: string;
}

export interface FFmpegStreamResult {
  /** 출력 스트림 (stdout 파이프) */
  stream: Readable;
  /** Content-Type */
  contentType: string;
  /** FFmpeg 프로세스 종료 Promise */
  done: Promise<void>;
}

/**
 * FFmpeg 명령어 실행
 * @param options FFmpeg 실행 옵션
 * @returns 처리된 결과 버퍼
 */
export async function executeFFmpeg(
  options: FFmpegOptions,
): Promise<FFmpegResult> {
  const tempDir = os.tmpdir();
  const inputFile = path.join(tempDir, `input-${Date.now()}`);
  const outputFile = path.join(
    tempDir,
    `output-${Date.now()}.${options.outputFormat}`,
  );

  try {
    // 1. 입력 파일 임시 저장
    await fs.writeFile(inputFile, options.input);

    // 2. FFmpeg 실행
    await runFFmpeg(inputFile, outputFile, options.args);

    // 3. 출력 파일 읽기
    const outputBuffer = await fs.readFile(outputFile);

    return {
      buffer: outputBuffer,
      format: options.outputFormat,
    };
  } finally {
    // 4. 임시 파일 정리
    await cleanup([inputFile, outputFile]);
  }
}

/**
 * FFmpeg 프로세스 실행
 */
function runFFmpeg(
  inputFile: string,
  outputFile: string,
  args: string[],
): Promise<void> {
  return new Promise((resolve, reject) => {
    const ffmpegArgs = ['-i', inputFile, ...args, outputFile];

    const ffmpeg = spawn('ffmpeg', ffmpegArgs, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stderr = '';

    ffmpeg.stderr.on('data', (data: Buffer) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg 실행 실패 (코드 ${code}): ${stderr}`));
      }
    });

    ffmpeg.on('error', (error) => {
      reject(new Error(`FFmpeg 프로세스 에러: ${error.message}`));
    });
  });
}

/**
 * 임시 파일 정리
 */
async function cleanup(files: string[]): Promise<void> {
  await Promise.all(
    files.map(async (file) => {
      try {
        await fs.unlink(file);
      } catch {
        // 파일이 없거나 삭제 실패해도 무시
      }
    }),
  );
}

/**
 * FFmpeg 파이프 스트리밍 실행
 *
 * stdin으로 입력을 전달하고 stdout에서 변환 결과를 스트리밍으로 읽습니다.
 * 임시 파일 없이 메모리 효율적으로 대용량 파일을 처리합니다.
 *
 * @param options 스트리밍 옵션
 * @returns 출력 스트림과 완료 Promise
 *
 * @example
 * const { stream, done, contentType } = executeFFmpegStream({
 *   input: gifBuffer,
 *   outputFormat: 'mp4',
 *   args: getGifToVideoStreamArgs({ format: 'mp4' }),
 *   contentType: 'video/mp4',
 * });
 *
 * // 클라이언트에 스트리밍 응답
 * res.header('Content-Type', contentType);
 * stream.pipe(res.raw);
 *
 * await done; // FFmpeg 완료 대기
 */
export function executeFFmpegStream(
  options: FFmpegStreamOptions,
): FFmpegStreamResult {
  const { input, outputFormat, args, contentType } = options;

  // FFmpeg 인자 구성: stdin 입력 (-i pipe:0), stdout 출력 (pipe:1)
  const ffmpegArgs = [
    '-i',
    'pipe:0', // stdin에서 입력 읽기
    ...args,
    '-f',
    outputFormat, // 출력 포맷 명시
    'pipe:1', // stdout으로 출력
  ];

  const ffmpeg = spawn('ffmpeg', ffmpegArgs, {
    stdio: ['pipe', 'pipe', 'pipe'], // stdin, stdout, stderr 모두 파이프
  });

  // stdin에 입력 전달 (Buffer 또는 Stream)
  if (Buffer.isBuffer(input)) {
    // Buffer인 경우: 한 번에 쓰기
    ffmpeg.stdin.write(input);
    ffmpeg.stdin.end();
  } else {
    // Readable 스트림인 경우: 파이프로 연결 (진정한 스트리밍)
    input.pipe(ffmpeg.stdin);
  }

  // stderr 수집 (에러 디버깅용)
  let stderr = '';
  ffmpeg.stderr.on('data', (data: Buffer) => {
    stderr += data.toString();
  });

  // 완료 Promise
  const done = new Promise<void>((resolve, reject) => {
    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg 스트리밍 실패 (코드 ${code}): ${stderr}`));
      }
    });

    ffmpeg.on('error', (error) => {
      reject(new Error(`FFmpeg 프로세스 에러: ${error.message}`));
    });
  });

  return {
    stream: ffmpeg.stdout,
    contentType,
    done,
  };
}

/**
 * 비디오 포맷 변환 옵션 생성 (Shallow Features)
 * mp4와 webm만 지원 (웹 호환 포맷)
 */
export function getVideoFormatArgs(format: 'mp4' | 'webm'): string[] {
  const presets = {
    mp4: [
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast', // 저지연 스트리밍
      '-tune',
      'zerolatency', // B-프레임 비활성화
      '-crf',
      '23',
      '-g',
      '30', // GOP: 30프레임마다 키프레임
      '-c:a',
      'aac',
      '-movflags',
      '+faststart', // 프로그레시브 다운로드 지원
    ],
    webm: [
      '-c:v',
      'libvpx-vp9',
      '-crf',
      '30',
      '-b:v',
      '0',
      '-deadline',
      'realtime', // VP9 저지연 모드
      '-cpu-used',
      '8', // 가장 빠른 인코딩
      '-c:a',
      'libopus',
    ],
  };

  return presets[format];
}

/**
 * 비디오 썸네일 생성 옵션
 * @param timeSeconds 추출 시점 (초 단위, 기본값: 0)
 */
export function getThumbnailArgs(timeSeconds = 0): string[] {
  return [
    '-ss',
    timeSeconds.toString(),
    '-vframes',
    '1',
    '-f',
    'image2',
    '-c:v',
    'mjpeg',
    '-q:v',
    '2', // 고품질 JPEG
  ];
}

/**
 * 비디오 애니메이션 프리뷰 생성 옵션 (Shallow Features)
 * @param duration 프리뷰 길이 (초 단위, 기본값: 3초)
 * @returns FFmpeg args
 */
export function getPreviewArgs(duration = 3): string[] {
  return [
    '-t',
    duration.toString(), // 길이 제한
    '-vf',
    'scale=320:-1', // 작은 크기로 리사이즈 (너비 320px, 비율 유지)
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast', // 저지연 스트리밍
    '-tune',
    'zerolatency', // B-프레임 비활성화
    '-crf',
    '28', // 낮은 품질 (파일 크기 감소)
    '-g',
    '15', // GOP: 15프레임마다 키프레임 (프리뷰는 짧으므로 더 자주)
    '-an', // 오디오 제거
    '-movflags',
    '+faststart', // 프로그레시브 다운로드 지원
  ];
}

/**
 * 오디오 비트레이트 변환 옵션
 */
export function getAudioBitrateArgs(bitrate: string): string[] {
  return ['-b:a', bitrate, '-c:v', 'copy'];
}

/**
 * 오디오 포맷 변환 옵션
 */
export function getAudioFormatArgs(format: string): string[] {
  const formatMap: Record<string, string[]> = {
    mp3: ['-c:a', 'libmp3lame', '-f', 'mp3'],
    wav: ['-c:a', 'pcm_s16le', '-f', 'wav'],
    ogg: ['-c:a', 'libvorbis', '-f', 'ogg'],
    aac: ['-c:a', 'aac', '-f', 'adts'],
  };

  const args = formatMap[format.toLowerCase()];
  if (!args) {
    throw new Error(`지원하지 않는 오디오 포맷: ${format}`);
  }

  return args;
}

/**
 * 오디오 샘플레이트 변환 옵션
 */
export function getAudioSampleRateArgs(sampleRate: number): string[] {
  return ['-ar', sampleRate.toString()];
}

/**
 * 메모리 효율적인 FFmpeg 옵션
 * t3a.medium (2 vCPU, 4GB RAM) 최적화
 */
export function getMemoryEfficientFFmpegArgs(): string[] {
  return [
    // 스트리밍 모드 (메모리 절약)
    '-fflags',
    '+genpts+igndts',

    // 스레드 제한 (CPU 사용 최적화)
    '-threads',
    '2',

    // 버퍼 크기 제한
    '-analyzeduration',
    '5000000',
    '-probesize',
    '5000000',

    // 메모리 절약을 위한 빠른 인코딩
    '-preset',
    'veryfast',
  ];
}

/**
 * 시간 제어 옵션 생성 (Audio 전용)
 * @param start 시작 시간 (초)
 * @param end 종료 시간 (초)
 * @param duration 재생 시간 (초)
 * @returns FFmpeg args
 *
 * 우선순위: start + duration > start + end > start only
 */
export function getTimeControlArgs(
  start?: number,
  end?: number,
  duration?: number,
): string[] {
  const args: string[] = [];

  if (start !== undefined && start >= 0) {
    args.push('-ss', start.toString());
  }

  if (duration !== undefined && duration > 0) {
    // start + duration이 있으면 duration 사용
    args.push('-t', duration.toString());
  } else if (start !== undefined && end !== undefined && end > start) {
    // start + end가 있으면 duration 계산
    const calculatedDuration = end - start;
    args.push('-t', calculatedDuration.toString());
  }

  return args;
}

/**
 * 오디오 정규화 옵션 생성 (Phase 2)
 * @returns FFmpeg args
 */
export function getNormalizeArgs(): string[] {
  return ['-af', 'loudnorm'];
}

/**
 * 오디오 페이드 효과 옵션 생성 (Phase 2)
 * @param fadeSeconds 페이드 시간 (초)
 * @returns FFmpeg args
 *
 * fadein과 fadeout을 동시에 적용
 */
export function getFadeArgs(fadeSeconds: number): string[] {
  if (fadeSeconds <= 0) {
    throw new Error(`Fade 시간은 0보다 커야 합니다: ${fadeSeconds}`);
  }

  return [
    '-af',
    `afade=t=in:st=0:d=${fadeSeconds},afade=t=out:st=${fadeSeconds}:d=${fadeSeconds}`,
  ];
}

/**
 * GIF 변환 옵션 생성
 * @param options GIF 변환 옵션
 * @returns FFmpeg args
 *
 * 2-pass 인코딩으로 최적화된 GIF 생성
 * - Pass 1: palette 생성
 * - Pass 2: palette를 사용한 GIF 인코딩
 */
export interface GifConversionOptions {
  /** 시작 시점 (초 단위) */
  start?: number;
  /** 종료 시점 (초 단위) */
  end?: number;
  /** 프레임 레이트 (기본값: 15 fps) */
  fps?: number;
  /** 품질 설정 (기본값: medium) */
  quality?: 'low' | 'medium' | 'high';
}

export function getGifConversionArgs(options: GifConversionOptions = {}): {
  paletteArgs: string[];
  gifArgs: string[];
} {
  const { start, end, fps = 15, quality = 'medium' } = options;

  // 품질별 설정
  const qualitySettings = {
    low: { width: 320, colors: 128 },
    medium: { width: 480, colors: 192 },
    high: { width: 640, colors: 256 },
  };

  const { width, colors } = qualitySettings[quality];

  // 공통 필터 옵션
  const filters: string[] = [];

  // FPS 제한
  filters.push(`fps=${fps}`);

  // 리사이징 (비율 유지)
  filters.push(`scale=${width}:-1:flags=lanczos`);

  const filterString = filters.join(',');

  // 시간 제어
  const timeArgs = getTimeControlArgs(start, end);

  // Pass 1: Palette 생성 args
  const paletteArgs = [
    ...timeArgs,
    '-vf',
    `${filterString},palettegen=max_colors=${colors}:stats_mode=diff`,
  ];

  // Pass 2: GIF 생성 args (palette 사용)
  // 주의: palette 파일 경로는 실행 시점에 동적으로 추가되어야 함
  const gifArgs = [
    ...timeArgs,
    '-i',
    '[PALETTE]', // placeholder - 실제 palette 파일 경로로 대체 필요
    '-lavfi',
    `${filterString}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5`,
    '-f',
    'gif',
  ];

  return { paletteArgs, gifArgs };
}

/**
 * 비디오 리사이징 옵션 생성 (Phase 1)
 * @param width 너비 (픽셀)
 * @param height 높이 (픽셀)
 * @returns FFmpeg args
 *
 * - 너비와 높이를 모두 지정하면 정확한 크기로 변환
 * - 하나만 지정하면 비율을 유지하면서 리사이징 (-1)
 * - 둘 다 지정하지 않으면 빈 배열 반환
 */
export function getVideoScaleArgs(width?: number, height?: number): string[] {
  if (!width && !height) {
    return [];
  }

  const scale =
    width && height
      ? `${width}:${height}`
      : width
        ? `${width}:-1`
        : `-1:${height}`;

  return ['-vf', `scale=${scale}`];
}

/**
 * 비디오 크롭 옵션 생성 (Phase 1)
 * @param width 크롭 너비
 * @param height 크롭 높이
 * @param x 시작 x 좌표 (기본값: 0)
 * @param y 시작 y 좌표 (기본값: 0)
 * @returns FFmpeg args
 */
export function getVideoCropArgs(
  width: number,
  height: number,
  x: number = 0,
  y: number = 0,
): string[] {
  return ['-vf', `crop=${width}:${height}:${x}:${y}`];
}

/**
 * 비디오 플립 옵션 생성 (Phase 1)
 * @param direction 플립 방향 ('horizontal' | 'vertical')
 * @returns FFmpeg args
 */
export function getVideoFlipArgs(
  direction: 'horizontal' | 'vertical',
): string[] {
  return ['-vf', direction === 'horizontal' ? 'hflip' : 'vflip'];
}

/**
 * 비디오 회전 옵션 생성 (Phase 1)
 * @param angle 회전 각도 (90 | 180 | 270)
 * @returns FFmpeg args
 *
 * - 90도: transpose=1 (시계방향)
 * - 270도: transpose=2 (반시계방향)
 * - 180도: hflip,vflip 조합
 */
export function getVideoTransposeArgs(angle: 90 | 180 | 270): string[] {
  if (angle === 90) {
    return ['-vf', 'transpose=1'];
  } else if (angle === 270) {
    return ['-vf', 'transpose=2'];
  } else {
    // 180도
    return ['-vf', 'hflip,vflip'];
  }
}

/**
 * 비디오 FPS 조정 옵션 생성 (Phase 1)
 * @param fps 프레임레이트
 * @returns FFmpeg args
 */
export function getVideoFPSArgs(fps: number): string[] {
  return ['-vf', `fps=${fps}`];
}

/**
 * GIF → Video 변환 옵션
 */
export interface GifToVideoOptions {
  /** 출력 포맷 */
  format: 'mp4' | 'webm';
  /** 출력 너비 (비율 유지, 짝수로 조정) */
  width?: number;
  /** 출력 높이 (비율 유지, 짝수로 조정) */
  height?: number;
  /** 품질 (1-100, 기본값: 80) */
  quality?: number;
}

/**
 * 이미지 → WebP 변환 옵션 (FFmpeg 기반)
 * 대용량 이미지(50MB+) 변환에 사용
 */
export interface ImageToWebpOptions {
  /** 출력 너비 (비율 유지) */
  width?: number;
  /** 출력 높이 (비율 유지) */
  height?: number;
  /** 품질 (1-100, 기본값: 85) */
  quality?: number;
  /** 무손실 압축 (PNG 등에 적합) */
  lossless?: boolean;
  /** 애니메이션 여부 (GIF/Animated WebP) */
  animated?: boolean;
}

/**
 * Quality → CRF 매핑
 * - MP4 (H.264): quality 1-100 → crf 51-18
 * - WebM (VP9): quality 1-100 → crf 63-15
 */
function qualityToCrf(quality: number, format: 'mp4' | 'webm'): number {
  const clampedQuality = Math.max(1, Math.min(100, quality));

  if (format === 'mp4') {
    // H.264: quality 1 → crf 51, quality 100 → crf 18
    return Math.round(51 - ((clampedQuality - 1) * (51 - 18)) / 99);
  }

  // VP9: quality 1 → crf 63, quality 100 → crf 15
  return Math.round(63 - ((clampedQuality - 1) * (63 - 15)) / 99);
}

/**
 * GIF → Video (MP4/WebM) 변환 옵션 생성
 *
 * @param options 변환 옵션
 * @returns FFmpeg args
 *
 * @example
 * // 기본 변환
 * getGifToVideoArgs({ format: 'mp4' })
 *
 * // 크기 + 품질 지정
 * getGifToVideoArgs({ format: 'webm', width: 800, quality: 85 })
 */
export function getGifToVideoArgs(options: GifToVideoOptions): string[] {
  const { format, width, height, quality = 80 } = options;
  const crf = qualityToCrf(quality, format);

  const args: string[] = [];

  // 비디오 필터 구성
  const filters: string[] = [];

  // 크기 조정 (있는 경우)
  if (width || height) {
    // -2는 짝수로 자동 조정 (H.264 요구사항)
    const scaleWidth = width ? `${width}` : '-2';
    const scaleHeight = height ? `${height}` : '-2';
    filters.push(`scale=${scaleWidth}:${scaleHeight}:flags=lanczos`);
  }

  // MP4는 짝수 픽셀 필수 (H.264 요구사항)
  if (format === 'mp4') {
    filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  }

  // 필터가 있으면 추가
  if (filters.length > 0) {
    args.push('-vf', filters.join(','));
  }

  if (format === 'mp4') {
    // H.264 인코딩 (저지연 + 호환성)
    args.push(
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast', // 저지연 스트리밍
      '-tune',
      'zerolatency', // B-프레임 비활성화
      '-crf',
      crf.toString(),
      '-pix_fmt',
      'yuv420p', // 광범위 호환성
      '-g',
      '30', // GOP: 30프레임마다 키프레임
      '-movflags',
      '+faststart', // Progressive playback
      '-an', // 오디오 제거 (GIF에는 오디오 없음)
    );
  } else {
    // VP9 인코딩 (저지연 + 알파 채널 지원)
    args.push(
      '-c:v',
      'libvpx-vp9',
      '-crf',
      crf.toString(),
      '-b:v',
      '0', // Constrained quality mode
      '-deadline',
      'realtime', // VP9 저지연 모드
      '-cpu-used',
      '8', // 가장 빠른 인코딩
      '-pix_fmt',
      'yuva420p', // 알파 채널 지원 (투명 GIF)
      '-an',
    );
  }

  return args;
}

/**
 * GIF → Video 스트리밍 변환 옵션 (파이프 출력용)
 */
export interface GifToVideoStreamOptions extends GifToVideoOptions {
  /** 스트리밍 모드 활성화 (MP4: fragmented, WebM: 기본 지원) */
  streaming?: boolean;
}

/**
 * GIF → Video (MP4/WebM) 스트리밍 변환 옵션 생성
 *
 * 파이프 출력(stdout)을 위한 FFmpeg 인자 생성
 * - MP4: Fragmented MP4 (fMP4)로 스트리밍 가능
 * - WebM: 기본적으로 스트리밍 지원
 *
 * @param options 변환 옵션
 * @returns FFmpeg args
 *
 * @remarks
 * Fragmented MP4는 일부 오래된 플레이어에서 호환성 이슈가 있을 수 있음
 * 최신 브라우저 및 플레이어에서는 정상 동작
 *
 * @example
 * // 스트리밍 MP4 변환
 * getGifToVideoStreamArgs({ format: 'mp4' })
 */
export function getGifToVideoStreamArgs(
  options: GifToVideoStreamOptions,
): string[] {
  const { format, width, height, quality = 80 } = options;
  const crf = qualityToCrf(quality, format);

  const args: string[] = [];

  // 비디오 필터 구성
  const filters: string[] = [];

  // 크기 조정 (있는 경우)
  if (width || height) {
    const scaleWidth = width ? `${width}` : '-2';
    const scaleHeight = height ? `${height}` : '-2';
    filters.push(`scale=${scaleWidth}:${scaleHeight}:flags=lanczos`);
  }

  // MP4는 짝수 픽셀 필수 (H.264 요구사항)
  if (format === 'mp4') {
    filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  }

  // 필터가 있으면 추가
  if (filters.length > 0) {
    args.push('-vf', filters.join(','));
  }

  if (format === 'mp4') {
    // H.264 인코딩 (저지연 스트리밍용 Fragmented MP4)
    args.push(
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast', // 가장 빠른 인코딩 (스트리밍 지연 최소화)
      '-tune',
      'zerolatency', // B-프레임 비활성화, 지연 최소화
      '-crf',
      crf.toString(),
      '-pix_fmt',
      'yuv420p',
      '-g',
      '30', // GOP 크기: 30프레임마다 키프레임 (1초마다 fragment 출력)
      // Fragmented MP4: 스트리밍 출력 가능
      // - frag_keyframe: 키프레임마다 fragment 생성
      // - empty_moov: moov atom을 비워서 시작 (스트리밍 필수)
      // - default_base_moof: 호환성 향상
      '-movflags',
      'frag_keyframe+empty_moov+default_base_moof',
      '-an',
    );
  } else {
    // VP9 인코딩 (저지연 스트리밍 + WebM)
    args.push(
      '-c:v',
      'libvpx-vp9',
      '-crf',
      crf.toString(),
      '-b:v',
      '0',
      '-deadline',
      'realtime', // VP9 저지연 모드
      '-cpu-used',
      '8', // 가장 빠른 인코딩 (0-8, 8이 가장 빠름)
      '-pix_fmt',
      'yuva420p',
      '-an',
    );
  }

  return args;
}

/**
 * 이미지 → WebP 변환 옵션 생성 (FFmpeg 기반)
 *
 * 대용량 이미지(50MB+)를 메모리 효율적으로 WebP로 변환
 * Sharp 대비 메모리 사용량이 적어 대용량 파일 처리에 적합
 *
 * @param options 변환 옵션
 * @returns FFmpeg args
 *
 * @example
 * // 기본 변환
 * getImageToWebpArgs({})
 *
 * // 리사이징 + 품질 지정
 * getImageToWebpArgs({ width: 800, quality: 85 })
 *
 * // 무손실 압축 (PNG 원본 품질 유지)
 * getImageToWebpArgs({ lossless: true })
 */
export function getImageToWebpArgs(options: ImageToWebpOptions = {}): string[] {
  const {
    width,
    height,
    quality = 85,
    lossless = false,
    animated = false,
  } = options;

  const args: string[] = [];

  // 비디오 필터 구성
  const filters: string[] = [];

  // 크기 조정 (있는 경우)
  if (width || height) {
    const scaleWidth = width ? `${width}` : '-1';
    const scaleHeight = height ? `${height}` : '-1';
    filters.push(`scale=${scaleWidth}:${scaleHeight}:flags=lanczos`);
  }

  // 필터가 있으면 추가
  if (filters.length > 0) {
    args.push('-vf', filters.join(','));
  }

  // WebP 인코딩 설정
  args.push('-c:v', 'libwebp');

  if (lossless) {
    // 무손실 압축
    args.push('-lossless', '1');
  } else {
    // 손실 압축 (품질 기반)
    // libwebp quality: 0-100 (높을수록 좋음)
    args.push('-quality', Math.max(0, Math.min(100, quality)).toString());
  }

  // 애니메이션 설정
  if (animated) {
    args.push('-loop', '0'); // 무한 루프
  }

  // 단일 프레임 출력 (정적 이미지)
  if (!animated) {
    args.push('-frames:v', '1');
  }

  return args;
}

/**
 * 벤치마크 테스트 헬퍼 유틸리티
 */

/**
 * 비동기 함수 실행 및 시간 측정
 */
export async function measureAsyncExecution<T>(
  fn: () => Promise<T>,
): Promise<{ result: T; duration: number }> {
  const start = performance.now();
  const result = await fn();
  const duration = performance.now() - start;

  return { result, duration };
}

/**
 * 워밍업 실행
 * 캐시 워밍업 및 JIT 최적화를 위해 사전 실행
 */
export async function warmup<T>(
  fn: () => Promise<T>,
  iterations: number,
): Promise<void> {
  for (let i = 0; i < iterations; i++) {
    await fn();
  }
}

/**
 * 여러 번 실행하고 결과 수집
 */
export async function runIterations<T>(
  fn: () => Promise<T>,
  iterations: number,
  onIteration?: (iteration: number, duration: number) => void,
): Promise<number[]> {
  const durations: number[] = [];

  for (let i = 0; i < iterations; i++) {
    const { duration } = await measureAsyncExecution(fn);
    durations.push(duration);

    if (onIteration) {
      onIteration(i + 1, duration);
    }
  }

  return durations;
}

/**
 * 타임아웃과 함께 실행
 */
export async function runWithTimeout<T>(
  fn: () => Promise<T>,
  timeout: number,
): Promise<{ result?: T; timedOut: boolean; duration: number }> {
  const start = performance.now();

  return Promise.race([
    fn().then((result) => ({
      result,
      timedOut: false,
      duration: performance.now() - start,
    })),
    new Promise<{ result?: T; timedOut: boolean; duration: number }>(
      (resolve) =>
        setTimeout(() => {
          resolve({
            timedOut: true,
            duration: performance.now() - start,
          });
        }, timeout),
    ),
  ]);
}

/**
 * 에러 핸들링과 함께 실행
 */
export async function runSafely<T>(
  fn: () => Promise<T>,
): Promise<{ result?: T; error?: Error; success: boolean }> {
  try {
    const result = await fn();
    return { result, success: true };
  } catch (error) {
    return { error: error as Error, success: false };
  }
}

/**
 * 대기 시간 (ms)
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 메모리 정리 (강제 GC)
 */
export function forceGC(): void {
  if (global.gc) {
    global.gc();
  }
}

/**
 * 콘솔 프로그레스 바 출력
 */
export function printProgress(
  current: number,
  total: number,
  label: string = '',
): void {
  const percentage = Math.floor((current / total) * 100);
  const filled = Math.floor(percentage / 2);
  const empty = 50 - filled;

  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  const info = label ? ` ${label}` : '';

  process.stdout.write(`\r[${bar}] ${percentage}%${info}`);

  if (current === total) {
    process.stdout.write('\n');
  }
}

/**
 * 무작위 지연
 */
export async function randomDelay(minMs: number, maxMs: number): Promise<void> {
  const delay = Math.random() * (maxMs - minMs) + minMs;
  await sleep(delay);
}

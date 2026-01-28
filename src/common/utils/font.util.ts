import subsetFont from 'subset-font';

/**
 * Font 유틸리티
 * 폰트 최적화를 위한 헬퍼 함수들
 */

export interface FontSubsetOptions {
  /** 서브셋팅할 텍스트 */
  text?: string;
  /** 유니코드 범위 (예: "U+0041-005A") */
  unicodeRange?: string;
  /** 출력 포맷 */
  targetFormat?: 'woff' | 'woff2' | 'truetype';
}

/**
 * 폰트 서브셋팅
 * 특정 글리프만 포함하도록 폰트 최적화
 */
export async function subsetFontFile(
  fontBuffer: Buffer,
  options: FontSubsetOptions,
): Promise<Buffer> {
  try {
    // 텍스트 또는 유니코드 범위 필요
    if (!options.text && !options.unicodeRange) {
      throw new Error('텍스트 또는 유니코드 범위가 필요합니다');
    }

    // 서브셋팅 옵션 구성
    const subsetOptions: {
      text?: string;
      targetFormat?: 'woff' | 'woff2' | 'truetype';
    } = {
      targetFormat: options.targetFormat || 'woff2',
    };

    // 텍스트 기반 서브셋팅
    if (options.text) {
      subsetOptions.text = options.text;
    }

    // 유니코드 범위는 텍스트로 변환
    if (options.unicodeRange && !options.text) {
      subsetOptions.text = unicodeRangeToText(options.unicodeRange);
    }

    // subset-font 실행
    // text가 항상 존재함을 보장 (위의 검증 로직에서 확인됨)
    if (!subsetOptions.text) {
      throw new Error('서브셋팅할 텍스트가 필요합니다');
    }

    const result = await subsetFont(
      fontBuffer,
      subsetOptions.text,
      subsetOptions.targetFormat
        ? { targetFormat: subsetOptions.targetFormat }
        : undefined,
    );

    return result;
  } catch (error) {
    throw new Error(
      `폰트 서브셋팅 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * 유니코드 범위를 텍스트로 변환
 * 예: "U+0041-005A" → "ABCD...Z"
 */
function unicodeRangeToText(unicodeRange: string): string {
  try {
    // "U+0041-005A" 형식 파싱
    const match = unicodeRange.match(/U\+([0-9A-Fa-f]+)-U\+([0-9A-Fa-f]+)/);
    if (!match) {
      // 단일 코드포인트 (예: "U+0041")
      const singleMatch = unicodeRange.match(/U\+([0-9A-Fa-f]+)/);
      if (singleMatch) {
        const codePoint = parseInt(singleMatch[1], 16);
        return String.fromCodePoint(codePoint);
      }
      throw new Error('유효하지 않은 유니코드 범위 형식');
    }

    const start = parseInt(match[1], 16);
    const end = parseInt(match[2], 16);

    // 범위가 너무 크면 제한 (메모리 보호)
    if (end - start > 10000) {
      throw new Error('유니코드 범위가 너무 큽니다 (최대 10000)');
    }

    let text = '';
    for (let codePoint = start; codePoint <= end; codePoint++) {
      text += String.fromCodePoint(codePoint);
    }

    return text;
  } catch (error) {
    throw new Error(
      `유니코드 범위 파싱 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * 폰트 포맷 변환
 *
 * ⚠️ 제한사항: subset-font는 text 인자가 필수이므로,
 * 서브셋팅 없이 순수한 포맷 변환만은 지원하지 않습니다.
 *
 * 현재는 원본 버퍼를 그대로 반환합니다.
 * 포맷 변환이 필요한 경우 subsetFontFile을 사용하세요.
 */
// eslint-disable-next-line @typescript-eslint/require-await
export async function convertFontFormat(
  fontBuffer: Buffer,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  targetFormat: 'woff' | 'woff2' | 'truetype',
): Promise<Buffer> {
  // subset-font는 text가 필수이므로 순수 포맷 변환 불가
  // 원본을 그대로 반환
  return fontBuffer;
}

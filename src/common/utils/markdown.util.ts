import { marked } from 'marked';
import matter from 'gray-matter';

/**
 * 마크다운 Front-matter 추출 결과
 */
export interface MarkdownMeta {
  /** Front-matter 메타데이터 */
  data: Record<string, unknown>;
  /** Front-matter를 제외한 마크다운 본문 */
  content: string;
}

/**
 * 마크다운을 HTML로 변환하는 옵션
 */
export interface ConvertMarkdownToHtmlOptions {
  /** XSS 방지를 위한 HTML 정제 (기본값: true) */
  sanitize?: boolean;
  /** GitHub Flavored Markdown 사용 (기본값: true) */
  gfm?: boolean;
  /** 줄바꿈을 <br>로 변환 (기본값: false) */
  breaks?: boolean;
}

/**
 * Front-matter를 추출하는 옵션
 */
export interface ExtractFrontmatterOptions {
  /** 빈 Front-matter일 때 null 반환 (기본값: false) */
  returnNullIfEmpty?: boolean;
}

/**
 * CSS 테마를 HTML에 적용
 */
export function applyTheme(html: string, theme: string): string {
  const themeClass =
    theme === 'github'
      ? 'markdown-body'
      : theme === 'dark'
        ? 'markdown-dark'
        : 'markdown-default';

  return `<div class="${themeClass}">${html}</div>`;
}

/**
 * 마크다운을 HTML로 변환
 *
 * @param markdown 마크다운 문자열
 * @param options 변환 옵션
 * @returns 변환된 HTML 문자열
 *
 * @example
 * ```typescript
 * const html = await convertMarkdownToHtml('# Hello World', { sanitize: true });
 * console.log(html); // '<h1>Hello World</h1>'
 * ```
 */
export async function convertMarkdownToHtml(
  markdown: string,
  options: ConvertMarkdownToHtmlOptions = {},
): Promise<string> {
  const {
    sanitize: shouldSanitize = true,
    gfm = true,
    breaks = false,
  } = options;

  // marked 옵션 설정
  marked.setOptions({
    gfm,
    breaks,
  });

  // 마크다운 → HTML 변환
  let html = await marked.parse(markdown);

  // HTML 정제 (XSS 방지)
  if (shouldSanitize) {
    html = sanitizeHtml(html);
  }

  return html;
}

/**
 * Front-matter 메타데이터 추출
 *
 * @param markdown 마크다운 문자열 (Front-matter 포함 가능)
 * @param options 추출 옵션
 * @returns 메타데이터와 본문
 *
 * @example
 * ```typescript
 * const md = `---
 * title: Hello
 * date: 2025-01-01
 * ---
 * # Content`;
 *
 * const meta = extractFrontmatter(md);
 * console.log(meta.data); // { title: 'Hello', date: '2025-01-01' }
 * console.log(meta.content); // '# Content'
 * ```
 */
export function extractFrontmatter(
  markdown: string,
  options: ExtractFrontmatterOptions = {},
): MarkdownMeta | null {
  const { returnNullIfEmpty = false } = options;

  const result = matter(markdown);

  // Front-matter가 비어있고 옵션이 설정되어 있으면 null 반환
  if (returnNullIfEmpty && Object.keys(result.data).length === 0) {
    return null;
  }

  return {
    data: result.data,
    content: result.content,
  };
}

/**
 * HTML을 정제하여 XSS 공격 방지
 *
 * 기본 정제 규칙:
 * - script, style 태그 제거
 * - 이벤트 핸들러 속성 제거 (onclick, onload 등)
 * - javascript: 프로토콜 제거
 *
 * @param html HTML 문자열
 * @returns 정제된 HTML 문자열
 *
 * @example
 * ```typescript
 * const dirtyHtml = '<script>alert("XSS")</script><p>Safe content</p>';
 * const cleanHtml = sanitizeHtml(dirtyHtml);
 * console.log(cleanHtml); // '<p>Safe content</p>'
 * ```
 *
 * @remarks
 * 프로덕션 환경에서는 DOMPurify나 sanitize-html 라이브러리 사용 권장
 */
export function sanitizeHtml(html: string): string {
  let sanitized = html;

  // script, style 태그 제거
  sanitized = sanitized.replace(
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    '',
  );
  sanitized = sanitized.replace(
    /<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi,
    '',
  );

  // 이벤트 핸들러 속성 제거 (on으로 시작하는 속성)
  sanitized = sanitized.replace(/\s+on\w+\s*=\s*["'][^"']*["']/gi, '');

  // javascript: 프로토콜 제거
  sanitized = sanitized.replace(/href\s*=\s*["']javascript:[^"']*["']/gi, '');

  return sanitized;
}

import { PDFDocument, degrees } from 'pdf-lib';
import { pdf } from 'pdf-to-img';
import sharp from 'sharp';

// pdf-parse는 타입 정의가 없는 CommonJS 모듈이므로 any로 처리
// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-require-imports
const pdfParse: any = require('pdf-parse');

/**
 * PDF 유틸리티
 * PDF 처리를 위한 헬퍼 함수들
 */

export interface PDFPageExtractOptions {
  pageNumber: number;
}

export interface PDFToImageOptions {
  pageNumber?: number;
  dpi?: number;
  format?: 'png' | 'jpg';
}

export interface PDFThumbnailOptions {
  width: number;
  pageNumber?: number;
}

/**
 * PDF에서 특정 페이지 추출
 */
export async function extractPDFPage(
  pdfBuffer: Buffer,
  options: PDFPageExtractOptions,
): Promise<Buffer> {
  try {
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const totalPages = pdfDoc.getPageCount();

    if (options.pageNumber < 1 || options.pageNumber > totalPages) {
      throw new Error(
        `페이지 번호가 유효하지 않습니다. 총 ${totalPages}페이지`,
      );
    }

    // 새 PDF 문서 생성
    const newPdfDoc = await PDFDocument.create();

    // 지정된 페이지 복사
    const [copiedPage] = await newPdfDoc.copyPages(pdfDoc, [
      options.pageNumber - 1,
    ]);
    newPdfDoc.addPage(copiedPage);

    // PDF 저장
    const pdfBytes = await newPdfDoc.save();
    return Buffer.from(pdfBytes);
  } catch (error) {
    throw new Error(
      `PDF 페이지 추출 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * PDF를 이미지로 변환
 */
export async function convertPDFToImage(
  pdfBuffer: Buffer,
  options: PDFToImageOptions,
): Promise<Buffer> {
  try {
    const dpi = options.dpi || 150;
    const format = options.format || 'png';
    const pageNumber = options.pageNumber || 1;

    // pdf-to-img로 변환
    const document = await pdf(pdfBuffer, {
      scale: dpi / 72, // 72 DPI가 기본
    });

    // 특정 페이지만 가져오기
    let currentPage = 0;
    for await (const image of document) {
      currentPage++;
      if (currentPage === pageNumber) {
        // Sharp로 포맷 변환
        let pipeline = sharp(image);

        if (format === 'jpg') {
          pipeline = pipeline.jpeg({ quality: 90 });
        } else {
          pipeline = pipeline.png();
        }

        return await pipeline.toBuffer();
      }
    }

    throw new Error(`페이지 ${pageNumber}를 찾을 수 없습니다`);
  } catch (error) {
    throw new Error(
      `PDF → 이미지 변환 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * PDF 썸네일 생성
 */
export async function generatePDFThumbnail(
  pdfBuffer: Buffer,
  options: PDFThumbnailOptions,
): Promise<Buffer> {
  try {
    // 먼저 이미지로 변환
    const imageBuffer = await convertPDFToImage(pdfBuffer, {
      pageNumber: options.pageNumber || 1,
      dpi: 150,
      format: 'png',
    });

    // Sharp로 리사이징
    return await sharp(imageBuffer)
      .resize(options.width, null, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .png()
      .toBuffer();
  } catch (error) {
    throw new Error(
      `PDF 썸네일 생성 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * PDF 페이지 범위 추출 (예: "1-5", "1,3,5")
 */
export async function extractPDFPageRange(
  pdfBuffer: Buffer,
  pageRange: string,
): Promise<Buffer> {
  try {
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const totalPages = pdfDoc.getPageCount();

    // 페이지 범위 파싱
    const pageNumbers = parsePageRange(pageRange, totalPages);

    if (pageNumbers.length === 0) {
      throw new Error('유효한 페이지 번호가 없습니다');
    }

    // 새 PDF 문서 생성
    const newPdfDoc = await PDFDocument.create();

    // 페이지들 복사
    const copiedPages = await newPdfDoc.copyPages(
      pdfDoc,
      pageNumbers.map((n) => n - 1),
    );

    copiedPages.forEach((page) => {
      newPdfDoc.addPage(page);
    });

    // PDF 저장
    const pdfBytes = await newPdfDoc.save();
    return Buffer.from(pdfBytes);
  } catch (error) {
    throw new Error(
      `PDF 페이지 범위 추출 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * 페이지 범위 문자열을 숫자 배열로 파싱
 * 예: "1-5" → [1, 2, 3, 4, 5]
 * 예: "1,3,5" → [1, 3, 5]
 * 예: "1-3,5,7-9" → [1, 2, 3, 5, 7, 8, 9]
 */
function parsePageRange(rangeStr: string, maxPage: number): number[] {
  const pages = new Set<number>();

  const parts = rangeStr.split(',').map((s) => s.trim());

  for (const part of parts) {
    if (part.includes('-')) {
      // 범위 (예: "1-5")
      const [start, end] = part.split('-').map((s) => parseInt(s.trim(), 10));
      if (isNaN(start) || isNaN(end) || start > end) {
        continue;
      }

      for (let i = start; i <= Math.min(end, maxPage); i++) {
        pages.add(i);
      }
    } else {
      // 단일 페이지 (예: "3")
      const page = parseInt(part, 10);
      if (!isNaN(page) && page >= 1 && page <= maxPage) {
        pages.add(page);
      }
    }
  }

  return Array.from(pages).sort((a, b) => a - b);
}

/**
 * PDF 텍스트 추출 인터페이스
 */
export interface PDFTextExtractResult {
  /** 추출된 텍스트 */
  text: string;
  /** 페이지 수 */
  numPages: number;
  /** 페이지별 텍스트 (옵션) */
  pageTexts?: string[];
}

/**
 * PDF 메타데이터 인터페이스
 */
export interface PDFMetadata {
  /** 제목 */
  title?: string;
  /** 작성자 */
  author?: string;
  /** 주제 */
  subject?: string;
  /** 키워드 */
  keywords?: string;
  /** 생성 프로그램 */
  creator?: string;
  /** PDF 생성 프로그램 */
  producer?: string;
  /** 생성 날짜 */
  creationDate?: Date;
  /** 수정 날짜 */
  modDate?: Date;
  /** 페이지 수 */
  numPages: number;
}

/**
 * PDF 회전 옵션
 */
export interface PDFRotateOptions {
  /** 페이지 번호 (1부터 시작, 0이면 전체 페이지) */
  pageNumber?: number;
  /** 회전 각도 (90, 180, 270) */
  rotation: 90 | 180 | 270;
}

/**
 * PDF 이미지 스케일 옵션
 */
export interface PDFImageScaleOptions {
  /** 스케일 배율 (0.5 - 2.0) */
  scale: number;
  /** 이미지 품질 (1-100) */
  quality?: number;
  /** 출력 포맷 */
  format?: 'png' | 'jpg';
}

/**
 * PDF에서 텍스트 추출
 * pdf-parse 라이브러리 사용
 */
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
export async function extractPdfText(
  pdfBuffer: Buffer,
  options?: { pageNumber?: number },
): Promise<PDFTextExtractResult> {
  try {
    const data = await pdfParse(pdfBuffer);

    // 특정 페이지의 텍스트만 추출하는 경우
    if (options?.pageNumber) {
      // pdf-parse는 페이지별 텍스트 추출을 직접 지원하지 않으므로
      // 전체 텍스트를 반환하고, 페이지 구분은 상위 레이어에서 처리
      return {
        text: data.text,
        numPages: data.numpages,
      };
    }

    return {
      text: data.text,
      numPages: data.numpages,
    };
  } catch (error) {
    throw new Error(
      `PDF 텍스트 추출 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
/* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */

/**
 * PDF 메타데이터 추출
 * pdf-parse와 pdf-lib 사용
 */
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
export async function extractPdfMetadata(
  pdfBuffer: Buffer,
): Promise<PDFMetadata> {
  try {
    const [parseData, pdfDoc] = await Promise.all([
      pdfParse(pdfBuffer),
      PDFDocument.load(pdfBuffer),
    ]);

    const info = parseData.info || {};
    const metadata: PDFMetadata = {
      numPages: pdfDoc.getPageCount(),
    };

    // pdf-parse에서 추출한 메타데이터
    if (info.Title) metadata.title = info.Title;
    if (info.Author) metadata.author = info.Author;
    if (info.Subject) metadata.subject = info.Subject;
    if (info.Keywords) metadata.keywords = info.Keywords;
    if (info.Creator) metadata.creator = info.Creator;
    if (info.Producer) metadata.producer = info.Producer;

    // 날짜 파싱
    if (info.CreationDate) {
      try {
        metadata.creationDate = parsePdfDate(info.CreationDate);
      } catch {
        // 날짜 파싱 실패 시 무시
      }
    }

    if (info.ModDate) {
      try {
        metadata.modDate = parsePdfDate(info.ModDate);
      } catch {
        // 날짜 파싱 실패 시 무시
      }
    }

    return metadata;
  } catch (error) {
    throw new Error(
      `PDF 메타데이터 추출 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
/* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */

/**
 * PDF 날짜 형식 파싱
 * PDF 날짜 형식: D:YYYYMMDDHHmmSS+HH'mm'
 */
function parsePdfDate(dateStr: string): Date {
  // D: 제거
  let str = dateStr.replace(/^D:/, '');

  // 타임존 정보 제거 (간단한 파싱을 위해)
  str = str.replace(/[+-]\d{2}'\d{2}'$/, '');
  str = str.replace(/[+-]\d{4}$/, '');
  str = str.replace(/Z$/, '');

  // YYYYMMDDHHMMSS 형식 파싱
  const year = parseInt(str.substring(0, 4), 10);
  const month = parseInt(str.substring(4, 6), 10) - 1; // 0-based
  const day = parseInt(str.substring(6, 8), 10);
  const hour = parseInt(str.substring(8, 10), 10) || 0;
  const minute = parseInt(str.substring(10, 12), 10) || 0;
  const second = parseInt(str.substring(12, 14), 10) || 0;

  return new Date(year, month, day, hour, minute, second);
}

/**
 * PDF 페이지 회전
 * pdf-lib 사용
 */
export async function rotatePdfPage(
  pdfBuffer: Buffer,
  options: PDFRotateOptions,
): Promise<Buffer> {
  try {
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const totalPages = pdfDoc.getPageCount();

    // 회전할 페이지 결정
    const pagesToRotate: number[] = [];
    if (!options.pageNumber || options.pageNumber === 0) {
      // 전체 페이지
      for (let i = 0; i < totalPages; i++) {
        pagesToRotate.push(i);
      }
    } else {
      // 특정 페이지
      if (options.pageNumber < 1 || options.pageNumber > totalPages) {
        throw new Error(`유효하지 않은 페이지 번호: ${options.pageNumber}`);
      }
      pagesToRotate.push(options.pageNumber - 1);
    }

    // 페이지 회전
    pagesToRotate.forEach((pageIndex) => {
      const page = pdfDoc.getPage(pageIndex);
      page.setRotation(degrees(options.rotation));
    });

    // PDF 저장
    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  } catch (error) {
    throw new Error(
      `PDF 페이지 회전 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * PDF를 이미지로 변환 후 스케일 조정
 * Sharp 사용
 */
export async function scalePdfImage(
  pdfBuffer: Buffer,
  options: PDFImageScaleOptions,
): Promise<Buffer> {
  try {
    // 먼저 PDF를 이미지로 변환
    const imageBuffer = await convertPDFToImage(pdfBuffer, {
      pageNumber: 1,
      dpi: 150,
      format: options.format || 'png',
    });

    // Sharp로 스케일 조정
    const image = sharp(imageBuffer);
    const metadata = await image.metadata();

    if (!metadata.width || !metadata.height) {
      throw new Error('이미지 크기 정보를 가져올 수 없습니다');
    }

    const newWidth = Math.round(metadata.width * options.scale);
    const newHeight = Math.round(metadata.height * options.scale);

    let pipeline = image.resize(newWidth, newHeight, {
      fit: 'fill',
    });

    // 포맷에 따라 품질 설정
    const format = options.format || 'png';
    const quality = options.quality || 90;

    if (format === 'jpg') {
      pipeline = pipeline.jpeg({ quality });
    } else {
      pipeline = pipeline.png({ quality });
    }

    return await pipeline.toBuffer();
  } catch (error) {
    throw new Error(
      `PDF 이미지 스케일 조정 실패: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

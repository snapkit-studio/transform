import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@/infrastructure/aws/s3.service';
import { LoggerService } from '@/logger/logger.service';
import * as XLSX from 'xlsx';
import {
  SpreadsheetTransformParams,
  SpreadsheetJsonResponse,
  hasSpreadsheetTransform,
  parseColumns,
} from './types/spreadsheet-transform.types';
import { buildS3Key } from '@/common/utils/s3-key.util';
import { ResourceStreamingService } from '@/common/services/resource-streaming.service';
import type { IResourceService } from '@/common/interfaces/resource-service.interface';
import type {
  StreamingResponse,
  BufferResponse,
} from '@/common/types/resource-processing.types';

/**
 * Spreadsheet Service
 * 스프레드시트 파일 처리 서비스
 *
 * 지원 기능:
 * - ✅ CSV/Excel 파일 → JSON 변환
 * - ✅ 헤더 추출
 * - ✅ 페이지네이션
 * - ✅ 특정 컬럼 선택
 * - ✅ 데이터 타입 자동 추론
 * - ✅ 빈 행 자동 제거
 */
@Injectable()
export class SpreadsheetService implements IResourceService {
  constructor(
    private readonly s3Service: S3Service,
    private readonly configService: ConfigService,
    private readonly logger: LoggerService,
    private readonly streamingService: ResourceStreamingService,
  ) {}

  /**
   * 원본 리소스 파일 가져오기
   * IResourceService 인터페이스 구현
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param spreadsheetKey S3 객체 키
   */
  async getOriginalResource(
    storageType: string,
    spreadsheetKey: string,
  ): Promise<BufferResponse | null> {
    return this.getOriginalSpreadsheet(storageType, spreadsheetKey);
  }

  /**
   * 원본 스프레드시트 파일 가져오기 (레거시 호환)
   * @param storageType 스토리지 타입 ('default' | 'user-s3')
   * @param filePath 파일 경로 (organizationId 포함)
   */
  async getOriginalSpreadsheet(
    storageType: string,
    filePath: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    try {
      // 통합된 credential 가져오기
      const credentials = this.s3Service.getCredentialsForResource(storageType);

      // S3 키 생성
      const s3Key = buildS3Key(storageType, filePath);

      const spreadsheetObject = await this.s3Service.getObjectWithCredentials(
        credentials,
        s3Key,
      );

      if (!spreadsheetObject.Body) {
        throw new Error(`스프레드시트를 찾을 수 없습니다: ${s3Key}`);
      }

      let spreadsheetBuffer: Buffer;
      if (spreadsheetObject.Body instanceof Buffer) {
        spreadsheetBuffer = spreadsheetObject.Body;
      } else {
        const chunks: Buffer[] = [];
        for await (const chunk of spreadsheetObject.Body as unknown as ReadableStream) {
          chunks.push(Buffer.from(chunk as string));
        }
        spreadsheetBuffer = Buffer.concat(chunks);
      }

      let contentType = spreadsheetObject.ContentType;
      if (!contentType) {
        const extension = filePath.split('.').pop()?.toLowerCase();
        contentType = this.getContentTypeFromExtension(extension || 'csv');
      }

      this.logger.log('원본 스프레드시트 로드 완료', {
        context: 'SpreadsheetService.getOriginalSpreadsheet',
        storageType,
        filePath,
        size: `${(spreadsheetBuffer.length / 1024).toFixed(2)}KB`,
      });

      return { buffer: spreadsheetBuffer, contentType };
    } catch (error) {
      this.logger.logError(
        'SpreadsheetService.getOriginalSpreadsheet',
        '스프레드시트 로드 실패',
        error as Error,
        { storageType, filePath },
      );
      return null;
    }
  }

  /**
   * 스트리밍 방식으로 원본 스프레드시트 가져오기
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async getOriginalResourceStream(
    storageType: string,
    spreadsheetKey: string,
  ): Promise<StreamingResponse> {
    return this.streamingService.getResourceStream(
      'spreadsheet',
      storageType,
      spreadsheetKey,
      (extension) => this.getContentTypeFromExtension(extension),
    );
  }

  /**
   * S3 Pre-signed URL 생성
   * IResourceService 인터페이스 구현
   * - ResourceStreamingService를 통해 공통 로직 사용
   */
  async generatePresignedUrl(
    storageType: string,
    spreadsheetKey: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    return this.streamingService.generatePresignedUrl(
      storageType,
      spreadsheetKey,
      expiresIn,
    );
  }

  /**
   * 스프레드시트 변환 처리
   * IResourceService 인터페이스 구현
   */
  transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
    fileExtension?: unknown,
  ): BufferResponse {
    return this.transformSpreadsheet(
      originalBuffer,
      transformParams as SpreadsheetTransformParams,
      (fileExtension as string) || 'csv',
    );
  }

  /**
   * 스프레드시트 변환 처리 (레거시 호환)
   * @param originalBuffer 원본 스프레드시트 버퍼
   * @param transform 변환 파라미터
   * @param fileExtension 파일 확장자
   */
  public transformSpreadsheet(
    originalBuffer: Buffer,
    transform: SpreadsheetTransformParams,
    fileExtension: string,
  ): { buffer: Buffer; contentType: string } {
    try {
      // 변환 파라미터가 없으면 원본 반환
      if (!hasSpreadsheetTransform(transform)) {
        return {
          buffer: originalBuffer,
          contentType: this.getContentTypeFromExtension(fileExtension),
        };
      }

      // JSON 변환이 기본
      if (!transform.format || transform.format === 'json') {
        const jsonData = this.convertToJson(originalBuffer, transform);

        const jsonBuffer = Buffer.from(JSON.stringify(jsonData, null, 2));

        this.logger.log('스프레드시트 → JSON 변환 완료', {
          context: 'SpreadsheetService.transformSpreadsheet',
          transform,
          size: `${(jsonBuffer.length / 1024).toFixed(2)}KB`,
          rows: jsonData.data.length,
        });

        return {
          buffer: jsonBuffer,
          contentType: 'application/json',
        };
      }

      // CSV나 XLSX로 변환 (원본 반환)
      return {
        buffer: originalBuffer,
        contentType: this.getContentTypeFromExtension(fileExtension),
      };
    } catch (error) {
      this.logger.logError(
        'SpreadsheetService.transformSpreadsheet',
        '스프레드시트 변환 실패',
        error as Error,
        { transform },
      );
      throw error;
    }
  }

  /**
   * 스프레드시트를 JSON으로 변환
   */
  private convertToJson(
    buffer: Buffer,
    transform: SpreadsheetTransformParams,
  ): SpreadsheetJsonResponse {
    // Workbook 읽기
    const workbook = XLSX.read(buffer, {
      type: 'buffer',
      raw: !transform.autoType, // autoType이 false면 raw 데이터 유지
    });

    // 시트 선택
    let worksheet: XLSX.WorkSheet;
    let sheetName: string;

    if (transform.sheet !== undefined) {
      // 숫자면 인덱스, 문자열이면 시트 이름
      if (typeof transform.sheet === 'number') {
        sheetName = workbook.SheetNames[transform.sheet];
      } else {
        sheetName = transform.sheet;
      }

      if (!sheetName || !workbook.Sheets[sheetName]) {
        throw new Error(`시트를 찾을 수 없습니다: ${transform.sheet}`);
      }

      worksheet = workbook.Sheets[sheetName];
    } else {
      // 첫 번째 시트 사용
      sheetName = workbook.SheetNames[0];
      worksheet = workbook.Sheets[sheetName];
    }

    // 범위 지정
    const range = transform.range
      ? XLSX.utils.decode_range(transform.range)
      : worksheet['!ref']
        ? XLSX.utils.decode_range(worksheet['!ref'])
        : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };

    // 헤더 행 위치
    const headerRowIndex = (transform.headerRow || 1) - 1;

    // 헤더 추출
    const headers: string[] = [];
    for (let col = range.s.c; col <= range.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({ r: headerRowIndex, c: col });
      const cell = worksheet[cellAddress] as XLSX.CellObject | undefined;
      headers.push(cell ? String(cell.v) : `Column ${col + 1}`);
    }

    // 헤더만 필요한 경우
    if (transform.headersOnly) {
      return {
        sheet: sheetName,
        totalRows: 0,
        headers,
        data: [],
      };
    }

    // 데이터 추출
    const allData: Record<string, unknown>[] = [];

    for (let row = headerRowIndex + 1; row <= range.e.r; row++) {
      const rowData: Record<string, unknown> = {};
      let isEmpty = true;

      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
        const cell = worksheet[cellAddress] as XLSX.CellObject | undefined;
        const header = headers[col - range.s.c];

        if (cell && cell.v !== undefined && cell.v !== null && cell.v !== '') {
          isEmpty = false;
          rowData[header] = transform.autoType
            ? this.convertType(cell.v as string | number | boolean)
            : cell.v;
        } else {
          rowData[header] = null;
        }
      }

      // 빈 행 제거
      if (transform.skipEmptyRows && isEmpty) {
        continue;
      }

      allData.push(rowData);
    }

    // 특정 컬럼만 선택
    let filteredData = allData;
    if (transform.columns) {
      const selectedColumns = parseColumns(transform.columns);
      if (selectedColumns) {
        filteredData = allData.map((row) => {
          const filteredRow: Record<string, unknown> = {};
          selectedColumns.forEach((col) => {
            if (row[col] !== undefined) {
              filteredRow[col] = row[col];
            }
          });
          return filteredRow;
        });
      }
    }

    // 페이지네이션
    const totalRows = filteredData.length;
    let paginatedData = filteredData;
    let paginationInfo: SpreadsheetJsonResponse['pagination'];

    if (transform.page && transform.limit) {
      const page = transform.page;
      const limit = transform.limit;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;

      paginatedData = filteredData.slice(startIndex, endIndex);

      paginationInfo = {
        page,
        limit,
        totalPages: Math.ceil(totalRows / limit),
      };
    }

    return {
      sheet: sheetName,
      totalRows,
      pagination: paginationInfo,
      headers: transform.columns
        ? parseColumns(transform.columns) || headers
        : headers,
      data: paginatedData,
    };
  }

  /**
   * 값의 타입을 자동 추론하여 변환
   */
  private convertType(value: string | number | boolean): unknown {
    // 이미 숫자나 불리언이면 그대로 반환
    if (typeof value === 'number' || typeof value === 'boolean') {
      return value;
    }

    // 문자열인 경우 타입 추론
    if (typeof value === 'string') {
      const trimmed = value.trim();

      // 빈 문자열
      if (trimmed === '') return null;

      // 불리언
      if (trimmed.toLowerCase() === 'true') return true;
      if (trimmed.toLowerCase() === 'false') return false;

      // 숫자 (정수 또는 소수)
      if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
        const num = parseFloat(trimmed);
        return isNaN(num) ? value : num;
      }

      // 날짜 (ISO 8601 형식)
      if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
        const date = new Date(trimmed);
        return isNaN(date.getTime()) ? value : date.toISOString();
      }

      return value;
    }

    return value;
  }

  private getContentTypeFromExtension(extension: string): string {
    const mimeTypes: Record<string, string> = {
      csv: 'text/csv',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      json: 'application/json',
    };
    return mimeTypes[extension] || 'application/octet-stream';
  }
}

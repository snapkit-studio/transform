import { Injectable } from '@nestjs/common';
import { FastifyRequest } from 'fastify';

/**
 * CDN 경로 파싱 결과
 */
export interface ParsedCdnPath {
  /** 조직 ID (경로의 첫 번째 세그먼트) */
  organizationId: string;
  /** 디렉터리 경로 (조직명과 파일명 사이의 경로) */
  directoryPath: string;
  /** 파일명 (경로의 마지막 세그먼트) */
  fileName: string;
}

/**
 * PathResolverService
 *
 * CDN URL 경로를 파싱하고 S3 키를 생성하는 서비스
 *
 * 주요 기능:
 * - CDN 경로 파싱: "/org/path/file.jpg" → { organizationId, directoryPath, fileName }
 * - S3 키 생성 (storageType 기반):
 *   * Default: "default-{filePath}"
 *   * User-S3: "{filePath}" (그대로)
 * - URL 인코딩 처리 (특수 문자, 공백, 한글 등)
 *
 * 모든 리소스 타입(image, video, audio, document, font)에서 공통으로 사용됨
 */
@Injectable()
export class PathResolverService {
  /**
   * storageType에 따른 S3 Key 생성 (신규)
   *
   * @param storageType - 'default' | 'user-s3'
   * @param filePath - 파일 경로 (organizationId 포함)
   * @returns S3 객체 키
   *
   * @example
   * buildS3KeyByStorageType('default', 'org-123/projects/banner.jpg')
   * // Returns: "default-org-123/projects/banner.jpg"
   *
   * @example
   * buildS3KeyByStorageType('user-s3', 'org-123/assets/logo.png')
   * // Returns: "assets/logo.png" (organizationId 제거됨)
   */
  buildS3KeyByStorageType(storageType: string, filePath: string): string {
    if (storageType === 'default') {
      return `default-${filePath}`;
    } else {
      // user-s3: organizationId 제거 (첫 번째 세그먼트)
      // filePath: "org-123/assets/logo.png" → S3 key: "assets/logo.png"
      const pathParts = filePath.split('/');
      return pathParts.slice(1).join('/');
    }
  }
  /**
   * CDN URL 경로를 파싱하여 조직 ID, 디렉터리, 파일명 추출
   *
   * 파싱 순서:
   * 1. 슬래시(/)로 경로 분할
   * 2. 빈 세그먼트 필터링
   * 3. 파일명 추출 (마지막 세그먼트)
   * 4. 디렉터리 경로 추출 (조직 ID과 파일명 사이)
   * 5. 조직명 추출 (첫 번째 세그먼트)
   *
   * @param fullPath - CDN 경로 (예: "organization/project/file.jpg")
   * @returns 파싱된 경로 정보
   *
   * @example
   * parseCdnPath("org/project/image.jpg")
   * // Returns: { organizationName: "org", directoryPath: "project", fileName: "image.jpg" }
   *
   * @example
   * parseCdnPath("org/file.jpg")
   * // Returns: { organizationName: "org", directoryPath: "", fileName: "file.jpg" }
   */
  parseCdnPath(fullPath: string): ParsedCdnPath {
    // 슬래시로 분할하고 빈 세그먼트 제거
    const pathParts = fullPath.split('/').filter(Boolean);

    // 1. 파일 이름 추출 (가장 마지막 부분)
    const fileName = pathParts[pathParts.length - 1];

    // 2. 디렉터리 경로 추출 (조직 이름과 파일 이름 사이)
    const directoryPath = pathParts.slice(1, pathParts.length - 1).join('/');

    // 3. 조직 이름 추출 (가장 첫 번째 부분)
    const organizationId = pathParts[0];

    return {
      organizationId,
      directoryPath,
      fileName,
    };
  }

  /**
   * S3 키 생성
   *
   * 형식: default-{organizationId}/{directoryPath}/{fileName}
   *
   * 특징:
   * - 조직명에 "default-" 접두사 자동 추가
   * - 경로 세그먼트(디렉터리, 파일명)는 URL 인코딩
   * - 조직명은 URL 인코딩하지 않음 (이미 default- 접두사 포함)
   * - 빈 디렉터리 경로 처리 (이중 슬래시 방지)
   *
   * @param organizationId - 조직 ID
   * @param directoryPath - 디렉터리 경로 (빈 문자열 가능)
   * @param fileName - 파일명
   * @returns S3 객체 키
   *
   * @example
   * buildS3Key("orgId", "project/assets", "image.jpg")
   * // Returns: "default-orgId/project/assets/image.jpg"
   *
   * @example
   * buildS3Key("orgId", "", "file.jpg")
   * // Returns: "default-orgId/file.jpg"
   *
   * @example
   * buildS3Key("orgId", "my project", "file (1).jpg")
   * // Returns: "default-orgId/my%20project/file%20(1).jpg"
   */
  buildS3Key(
    organizationId: string,
    directoryPath: string,
    fileName: string,
  ): string {
    // 경로 세그먼트 구성
    const parts = [
      `default-${organizationId}`,
      ...(directoryPath ? directoryPath.split('/') : []),
      fileName,
    ];

    // 조직명을 제외한 모든 세그먼트를 URL 인코딩
    return parts
      .map((part, index) => {
        // organizationId은 이미 default- 접두사가 추가되었으므로 그대로 사용
        if (index === 0) {
          return part;
        }
        // 나머지 경로는 URL 인코딩 (특수 문자, 공백, 한글 등)
        return encodeURIComponent(part);
      })
      .join('/');
  }

  /**
   * FastifyRequest에서 S3 키 추출
   *
   * CDN 요청 URL에서 리소스 경로를 파싱하여 S3 키를 생성합니다.
   * 모든 리소스 타입(image, video, audio, document, font)에서 사용 가능합니다.
   *
   * 처리 순서:
   * 1. 쿼리스트링 제거
   * 2. `/cdn/v1/{resourceType}/` 패턴으로 정규식 매칭
   * 3. 매칭된 경로를 parseCdnPath로 파싱
   * 4. buildS3Key로 S3 키 생성
   *
   * @param request - Fastify 요청 객체
   * @param resourceType - 리소스 타입 (image, video, audio, document, font)
   * @returns S3 객체 키 (매칭 실패 시 빈 문자열)
   *
   * @example
   * // URL: /cdn/v1/image/org/project/file.jpg?transform=w:800
   * extractS3KeyFromCdnRequest(request, 'image')
   * // Returns: "default-org/project/file.jpg"
   *
   * @example
   * // URL: /cdn/v1/video/org/videos/sample.mp4
   * extractS3KeyFromCdnRequest(request, 'video')
   * // Returns: "default-org/videos/sample.mp4"
   */
  extractS3KeyFromCdnRequest(
    request: FastifyRequest,
    resourceType: string,
  ): string {
    // 쿼리스트링 제거
    const urlPath = request.url.split('?')[0];

    // /cdn/v1/{resourceType}/{organizationId}/{...path} 패턴 매칭
    const pattern = new RegExp(
      `^\\/cdn\\/v1\\/${resourceType}\\/([^/]+)\\/(.+)$`,
    );
    const match = urlPath.match(pattern);

    // 매칭 실패 시 빈 문자열 반환
    if (!match) {
      return '';
    }

    // match[1]: organizationId, match[2]: 남은 경로
    // parseCdnPath는 전체 경로를 기대하므로 organizationId을 다시 추가
    const fullPath = `${match[1]}/${match[2]}`;

    // 경로 파싱
    const { organizationId, directoryPath, fileName } =
      this.parseCdnPath(fullPath);

    // S3 키 생성
    return this.buildS3Key(organizationId, directoryPath, fileName);
  }
}

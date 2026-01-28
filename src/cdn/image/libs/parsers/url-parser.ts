import { Injectable } from '@nestjs/common';

/**
 * CDN URL 파싱을 담당하는 서비스
 */
@Injectable()
export class UrlParser {
  /**
   * 쿼리스트링을 제외한 URL 경로를 반환합니다.
   *
   * @param fullUrl - 쿼리스트링을 포함한 전체 URL
   * @returns 쿼리스트링이 제거된 경로
   * @example
   * extractUrlPath('/cdn/v1/image/org/file.jpg?w=800') // returns '/cdn/v1/image/org/file.jpg'
   */
  extractUrlPath(fullUrl: string): string {
    return fullUrl.split('?')[0];
  }

  /**
   * CDN 경로에서 organization name과 나머지 경로를 추출합니다.
   *
   * @param urlPath - 쿼리스트링이 제거된 URL 경로
   * @returns organization name과 나머지 경로를 포함한 객체
   * @example
   * parseCdnUrlPath('/cdn/v1/image/myorg/dir/file.jpg')
   * // returns { organizationName: 'myorg', remainingPath: 'dir/file.jpg' }
   */
  parseCdnUrlPath(urlPath: string): {
    organizationName: string;
    remainingPath: string;
  } {
    const match = urlPath.match(/^\/cdn\/v1\/image\/([^/]+)\/(.+)$/);

    if (!match) {
      return {
        organizationName: '',
        remainingPath: '',
      };
    }

    return {
      organizationName: match[1],
      remainingPath: match[2],
    };
  }

  /**
   * 전체 URL에서 이미지 경로를 추출합니다.
   * 이 메서드는 extractUrlPath와 parseCdnUrlPath를 조합한 헬퍼 메서드입니다.
   *
   * @param fullUrl - 쿼리스트링을 포함한 전체 URL
   * @returns 나머지 경로 (organization name 이후의 경로)
   * @example
   * extractImagePath('/cdn/v1/image/myorg/dir/file.jpg?w=800')
   * // returns 'dir/file.jpg'
   */
  extractImagePath(fullUrl: string): string {
    const urlPath = this.extractUrlPath(fullUrl);
    const { remainingPath } = this.parseCdnUrlPath(urlPath);
    return remainingPath;
  }
}

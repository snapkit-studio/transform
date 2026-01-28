import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

/**
 * CDN URL에서 파라미터를 추출하는 커스텀 데코레이터
 *
 * URL 형식: /cdn/v1/{storageType}/{resourceType}/{organizationId}/{...filePath}
 * 예시: /cdn/v1/user-s3/image/org-uuid-1234/images/file.png
 *
 * @returns {CdnParams} 추출된 CDN 파라미터
 */
export interface CdnParams {
  storageType: string;
  resourceType: string;
  filePath: string;
}

export const CdnParams = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CdnParams => {
    const request = ctx.switchToHttp().getRequest<FastifyRequest>();
    const url = request.url || '';

    // 쿼리 파라미터 제거
    const [urlPath] = url.split('?');

    // URL을 '/'로 분리하고 빈 문자열 제거
    const pathParts = urlPath.split('/').filter((p) => p);

    // URL 구조: ['cdn', 'v1', '{storageType}', '{resourceType}', '{organizationId}', ...filePath]
    const storageType = pathParts[2] || '';
    const resourceType = pathParts[3] || '';

    // filePath는 organizationId를 포함한 모든 경로 조각을 결합
    // buildS3Key에서 'default-{filePath}' 형태로 S3 키를 생성하므로 organizationId 포함 필요
    const filePath = pathParts.slice(4).join('/');

    return {
      storageType,
      resourceType,
      filePath,
    };
  },
);

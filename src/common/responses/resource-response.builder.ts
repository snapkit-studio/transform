import { TransformFailureReason } from '@/common/transform/transform.types';
import {
  buildContentDisposition,
  extractFilenameFromKey,
  getExtensionFromContentType,
} from '@/common/utils/content-disposition.util';
import { Injectable } from '@nestjs/common';
import { FastifyReply } from 'fastify';

/**
 * 리소스 응답 결과 타입
 * BufferResponse(단순 버퍼)와 BaseTransformResult(변환 결과) 모두 지원
 */
export interface ResourceResponseResult {
  buffer: Buffer;
  contentType: string;
  isOriginal?: boolean;
  failureReason?: TransformFailureReason;
  failureMessage?: string;
  failureSuggestion?: string;
}

/**
 * 리소스 응답 빌더 서비스
 *
 * 모든 CDN 리소스 타입(image, audio, video, document, font, icon, lottie, markdown, spreadsheet)의
 * 응답 헤더 및 바디를 생성하여 클라이언트에 전송
 *
 * - Content-Type 설정
 * - Content-Disposition (RFC 5987 준수)
 * - Cache-Control 설정
 * - 변환 실패 시 헤더 추가 (X-Transform-Original, X-Transform-Transform-Failed, X-Transform-Reason)
 *
 * @Injectable 데코레이터를 통해 NestJS 의존성 주입 시스템에서 사용 가능
 */
@Injectable()
export class ResourceResponseBuilder {
  /**
   * 리소스 응답을 생성하여 클라이언트에 전송
   *
   * @param reply - Fastify 응답 객체
   * @param result - 변환된 리소스 결과
   * @param resourceKey - 리소스 키 (파일명 추출용)
   * @param dispositionParam - Content-Disposition 파라미터 (옵션)
   * @returns Fastify 응답 객체
   *
   * @example
   * ```typescript
   * const builder = new ResourceResponseBuilder();
   * builder.send(reply, result, 'example-org/test.jpg');
   * builder.send(reply, result, 'example-org/test.jpg', '1'); // attachment
   * builder.send(reply, result, 'example-org/test.jpg', 'my-photo'); // attachment with custom name
   * ```
   */
  send(
    reply: FastifyReply,
    result: ResourceResponseResult,
    resourceKey: string,
    dispositionParam?: string,
  ): FastifyReply {
    // Content-Type 설정
    reply.header('Content-Type', result.contentType);

    // Content-Disposition 설정 (파일명 UTF-8 인코딩)
    const extension = getExtensionFromContentType(result.contentType);
    const filename = extractFilenameFromKey(resourceKey, extension);
    const contentDisposition = buildContentDisposition(
      filename,
      dispositionParam,
    );
    reply.header('Content-Disposition', contentDisposition);
    reply.header('X-Transform-Transform-Failed', 'false');

    // Content-Length 설정 (HEAD 요청 시에도 정확한 크기 반환)
    reply.header('Content-Length', result.buffer.length.toString());

    // Cache-Control 설정
    // 원본 리소스: 1년 캐시 (변경 없음)
    // 변환 리소스: 1년 캐시 (동일 transform 파라미터면 동일 결과)
    reply.header('Cache-Control', 'public, max-age=31536000, immutable');

    // 에러가 발생한 경우
    if (result.failureReason) {
      reply.header('X-Transform-Original', 'true');
      reply.header('X-Transform-Transform-Failed', 'true');

      // 실패 사유가 있는 경우 헤더에 추가
      if (result.failureReason) {
        reply.header('X-Transform-Reason', result.failureReason);
      }
      if (result.failureMessage) {
        reply.header('X-Transform-Message', result.failureMessage);
      }
      if (result.failureSuggestion) {
        reply.header('X-Transform-Suggestion', result.failureSuggestion);
      }
    }

    // 응답 전송
    return reply.send(result.buffer);
  }

  /**
   * 원본 리소스 응답을 생성하여 클라이언트에 전송
   * 변환 없이 원본을 그대로 반환할 때 사용 (프로덕션 환경, 타임아웃 등)
   *
   * @param reply - Fastify 응답 객체
   * @param resource - 원본 리소스 (buffer, contentType)
   * @param resourceKey - 리소스 키 (파일명 추출용)
   * @param reason - 원본 반환 사유 (X-Transform-Reason 헤더에 설정)
   * @param dispositionParam - Content-Disposition 파라미터 (옵션)
   * @returns Fastify 응답 객체
   *
   * @example
   * ```typescript
   * const builder = new ResourceResponseBuilder();
   * builder.sendOriginal(reply, resource, 'example-org/test.jpg', 'timeout');
   * builder.sendOriginal(reply, resource, 'example-org/test.jpg', 'production-env', '1');
   * ```
   */
  sendOriginal(
    reply: FastifyReply,
    resource: { buffer: Buffer; contentType: string },
    resourceKey: string,
    reason: string,
    dispositionParam?: string,
  ): FastifyReply {
    // Content-Type 설정
    reply.header('Content-Type', resource.contentType);

    // Content-Disposition 설정 (파일명 UTF-8 인코딩)
    const extension = getExtensionFromContentType(resource.contentType);
    const filename = extractFilenameFromKey(resourceKey, extension);
    const contentDisposition = buildContentDisposition(
      filename,
      dispositionParam,
    );
    reply.header('Content-Disposition', contentDisposition);

    // Content-Length 설정 (HEAD 요청 시에도 정확한 크기 반환)
    reply.header('Content-Length', resource.buffer.length.toString());

    // Cache-Control 설정 (1년)
    reply.header('Cache-Control', 'public, max-age=31536000, immutable');

    // 원본 반환 헤더 설정
    reply.header('X-Transform-Original', 'true');
    reply.header('X-Transform-Transform-Failed', 'true');
    reply.header('X-Transform-Reason', reason);

    // 응답 전송
    return reply.send(resource.buffer);
  }
}

import { LoggerService } from '@/logger/logger.service';
import { Injectable, NestMiddleware } from '@nestjs/common';
import { FastifyRequest, FastifyReply } from 'fastify';

/**
 * CDN Request Logger Middleware
 *
 * CDN 요청을 로깅하고 모니터링합니다.
 * 실제 resourceType 결정은 각 컨트롤러에서 처리합니다:
 * - 확장자 기반: 기존 컨트롤러 (ImageController, VideoController 등)
 * - _unknown_ 마커: UnknownController → UnknownService
 *
 * 처리 흐름:
 * 1. main.ts의 rewriteUrl이 URL을 재작성
 *    - 확장자 있음 → resourceType 주입 → 기존 컨트롤러 처리
 *    - 확장자 없음 → '_unknown_' 마커 주입 → UnknownController 처리
 * 2. 이 Middleware는 로깅만 수행
 * 3. 각 컨트롤러에서 실제 처리
 */
@Injectable()
export class CdnRequestLoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: LoggerService) {}

  use(req: FastifyRequest, res: FastifyReply, next: () => void) {
    const url = req.url || '';

    console.log('🔧 [MIDDLEWARE EXECUTED] 🔧', {
      url,
      method: req.method,
      timestamp: new Date().toISOString(),
    });

    this.logger.log('🔧 CDN Request Logger Middleware 진입', {
      url,
      method: req.method,
    });

    // /cdn/v1/로 시작하는 요청만 로깅
    if (!url.startsWith('/cdn/v1/')) {
      this.logger.debug('⏭️  CDN 요청 아님, Middleware 스킵', { url });
      next();
      return;
    }

    // 쿼리스트링 분리
    const [urlPath] = url.split('?');

    // Path 파싱
    const pathParts = urlPath.split('/').filter((p) => p);

    this.logger.log('📋 URL 파싱 결과', {
      urlPath,
      pathParts,
      pathPartsLength: pathParts.length,
    });

    // 최소 4개 이상: ['cdn', 'v1', 'storageType', 'resourceType/filePath...']
    if (pathParts.length < 4) {
      this.logger.warn('⚠️  비정상 URL 구조 (pathParts < 4)', { pathParts });
      next();
      return;
    }

    const storageType = pathParts[2]; // 'default' | 'user-s3'

    // URL 구조: /cdn/v1/{storageType}/{resourceType}/{...filePath}
    if (pathParts.length < 5) {
      this.logger.warn('⚠️  resourceType이 없는 URL', {
        pathParts,
        storageType,
      });
      next();
      return;
    }

    const resourceType = pathParts[3];
    const filePath = pathParts.slice(4).join('/');

    this.logger.log('🎯 CDN 요청 정보', {
      storageType,
      resourceType,
      filePath,
      isUnknown: resourceType === '_unknown_',
    });

    // Request 객체에 정보 추가 (컨트롤러에서 사용 가능)
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (req as any).storageType = storageType;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (req as any).resourceType = resourceType;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (req as any).filePath = filePath;

    this.logger.log('🏁 Middleware 처리 완료, 컨트롤러로 전달', {
      storageType,
      resourceType,
      filePath,
    });

    next();
  }
}

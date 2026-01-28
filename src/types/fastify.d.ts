import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    /**
     * 크레딧 소진 여부 (무료 사용자)
     * @deprecated 오픈소스 버전에서는 사용되지 않음
     */
    creditExhausted?: boolean;
  }
}

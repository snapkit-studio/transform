import 'fastify';

// Fastify 타입 확장 (필요시 추가)
declare module 'fastify' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface FastifyRequest {}
}

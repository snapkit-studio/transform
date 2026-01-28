import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const setupSwagger = (app: INestApplication) => {
  const config = new DocumentBuilder()
    .setTitle('Asset Transform Server OpenAPI')
    .setDescription('All about Asset Transform Server API')
    // .addCookieAuth('Authentication')
    .addApiKey(
      {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
        description: 'API Key',
      },
      'x-api-key',
    )
    .addSecurityRequirements('x-api-key', [])
    .setVersion('3.0')
    .addServer('http://localhost:4001/', 'development', {
      environment: {
        default: 'development',
        description: 'Development environment',
        enum: ['development'],
      },
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('/docs', app, document);
};

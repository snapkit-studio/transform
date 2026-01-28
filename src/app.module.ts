import { CdnModule } from '@/cdn/cdn.module';
import { HealthController } from '@/health/health.controller';
import { HealthModule } from '@/health/health.module';
import { LoggerModule } from '@/logger/logger.module';
import * as Joi from '@hapi/joi';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TerminusModule } from '@nestjs/terminus';
import { SentryModule } from '@sentry/nestjs/setup';

import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    SentryModule.forRoot(),
    LoggerModule,
    ConfigModule.forRoot({
      validationSchema: Joi.object({
        NODE_ENV: Joi.string().required(),
        ENVIRONMENT: Joi.string().required(),

        // AWS S3 설정
        AWS_CREDENTIAL_ACCESS_KEY: Joi.string().required(),
        AWS_CREDENTIAL_SECRET_ACCESS_KEY: Joi.string().required(),
        AWS_S3_REGION: Joi.string().required(),
        AWS_S3_BUCKET: Joi.string().required(),
        AWS_ACCOUNT_ID: Joi.string().required(),
        AWS_CF_CDN_DISTRIBUTION_ID: Joi.string().required(),

        // Sentry (옵셔널)
        SENTRY_DSN: Joi.string().optional(),
        SENTRY_AUTH_TOKEN: Joi.string().optional(),
        SENTRY_RELEASE: Joi.string().optional(),
      }),
    }),
    TerminusModule,
    HealthModule,
    CdnModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}

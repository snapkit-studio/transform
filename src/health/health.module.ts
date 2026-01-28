import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';

@Module({
  imports: [
    TerminusModule.forRoot({
      logger: true,
      errorLogStyle: 'pretty',
      gracefulShutdownTimeoutMs: 60000,
    }),
  ],
  providers: [],
  exports: [],
})
export class HealthModule {}

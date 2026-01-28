import { Controller, Get } from '@nestjs/common';
import {
  DiskHealthIndicator,
  HealthCheck,
  HealthCheckService,
  MemoryHealthIndicator,
} from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private memory: MemoryHealthIndicator,
    private disk: DiskHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      // 메모리 heap 사용량 체크 (1.5GB 제한)
      () => this.memory.checkHeap('memory_heap', 1.5 * 1024 * 1024 * 1024), // 1.5GB

      // 디스크 사용량 체크 (기본값 85%)
      () =>
        this.disk.checkStorage('disk', {
          path: '/',
          thresholdPercent: 0.85,
        }),
    ]);
  }
}

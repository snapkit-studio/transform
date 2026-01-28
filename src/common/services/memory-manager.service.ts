import { Injectable, Logger } from '@nestjs/common';
import {
  ResourceType,
  estimateMemoryUsage,
  RESOURCE_LIMITS,
} from '@/config/resource-limits.config';

/**
 * 메모리 관리 서비스
 * t3a.medium (4GB RAM) 인스턴스에서 안전한 메모리 사용 관리
 */
@Injectable()
export class MemoryManagerService {
  private readonly logger = new Logger(MemoryManagerService.name);

  /** 메모리 임계값 (80%) */
  private readonly MEMORY_THRESHOLD = 0.8;

  /** 메모리 안전 버퍼 (20%) */
  private readonly SAFETY_BUFFER = 1.2;

  /**
   * 파일 처리 가능 여부 확인
   * @param size 파일 크기 (bytes)
   * @param type 리소스 타입
   * @returns 처리 가능 여부
   */
  canProcessFile(size: number, type: ResourceType): boolean {
    const usage = process.memoryUsage();
    const availableMemory = usage.heapTotal - usage.heapUsed;

    // 예상 메모리 사용량 계산
    const estimatedUsage = estimateMemoryUsage(size, type);

    // 안전 버퍼 포함 여부 확인
    const required = estimatedUsage * this.SAFETY_BUFFER;

    const canProcess = availableMemory > required;

    if (!canProcess) {
      this.logger.warn('메모리 부족으로 처리 불가', {
        type,
        fileSize: `${(size / 1024 / 1024).toFixed(2)}MB`,
        estimatedUsage: `${(estimatedUsage / 1024 / 1024).toFixed(2)}MB`,
        availableMemory: `${(availableMemory / 1024 / 1024).toFixed(2)}MB`,
        requiredMemory: `${(required / 1024 / 1024).toFixed(2)}MB`,
      });
    }

    return canProcess;
  }

  /**
   * 충분한 메모리가 확보될 때까지 대기
   * @param requiredMemory 필요한 메모리 (bytes)
   * @param maxWaitTime 최대 대기 시간 (ms)
   */
  async waitForMemory(
    requiredMemory: number,
    maxWaitTime = 30000,
  ): Promise<void> {
    const startTime = Date.now();

    return new Promise((resolve, reject) => {
      const check = setInterval(() => {
        const usage = process.memoryUsage();
        const available = usage.heapTotal - usage.heapUsed;

        // 충분한 메모리 확보됨
        if (available > requiredMemory) {
          clearInterval(check);
          this.logger.log('메모리 확보 완료', {
            available: `${(available / 1024 / 1024).toFixed(2)}MB`,
            required: `${(requiredMemory / 1024 / 1024).toFixed(2)}MB`,
            waitTime: `${Date.now() - startTime}ms`,
          });
          resolve();
          return;
        }

        // 타임아웃
        if (Date.now() - startTime > maxWaitTime) {
          clearInterval(check);
          reject(
            new Error(
              `메모리 확보 타임아웃 (${maxWaitTime}ms). 사용 가능: ${(available / 1024 / 1024).toFixed(2)}MB, 필요: ${(requiredMemory / 1024 / 1024).toFixed(2)}MB`,
            ),
          );
        }
      }, 1000);
    });
  }

  /**
   * 현재 메모리 상태 확인
   */
  getMemoryStatus(): {
    heapUsed: number;
    heapTotal: number;
    heapUsedPercentage: number;
    isHealthy: boolean;
  } {
    const usage = process.memoryUsage();
    const heapUsedPercentage = (usage.heapUsed / usage.heapTotal) * 100;

    return {
      heapUsed: usage.heapUsed,
      heapTotal: usage.heapTotal,
      heapUsedPercentage,
      isHealthy: heapUsedPercentage < this.MEMORY_THRESHOLD * 100,
    };
  }

  /**
   * 메모리 압박 상태 확인
   */
  isMemoryPressure(): boolean {
    const usage = process.memoryUsage();
    const usagePercentage = usage.heapUsed / usage.heapTotal;

    return usagePercentage > this.MEMORY_THRESHOLD;
  }

  /**
   * 가비지 컬렉션 강제 실행 (Node.js --expose-gc 필요)
   */
  forceGarbageCollection(): void {
    if (global.gc) {
      this.logger.log('가비지 컬렉션 실행');
      global.gc();
    } else {
      this.logger.warn(
        '가비지 컬렉션 사용 불가. Node.js를 --expose-gc 옵션으로 실행하세요.',
      );
    }
  }

  /**
   * 동시 처리 가능 여부 확인
   */
  canProcessConcurrent(type: ResourceType, currentCount: number): boolean {
    const typeKey = type.toUpperCase() as keyof typeof RESOURCE_LIMITS;
    const limit = RESOURCE_LIMITS[typeKey].MAX_CONCURRENT;
    return currentCount < limit;
  }

  /**
   * 정기적인 메모리 모니터링 시작
   */
  startMemoryMonitoring(intervalMs = 10000): NodeJS.Timeout {
    return setInterval(() => {
      const status = this.getMemoryStatus();

      if (!status.isHealthy) {
        this.logger.warn('높은 메모리 사용률 감지', {
          heapUsed: `${(status.heapUsed / 1024 / 1024).toFixed(2)}MB`,
          heapTotal: `${(status.heapTotal / 1024 / 1024).toFixed(2)}MB`,
          percentage: `${status.heapUsedPercentage.toFixed(2)}%`,
        });

        // 메모리 압박 시 GC 시도
        if (status.heapUsedPercentage > 85) {
          this.forceGarbageCollection();
        }
      }
    }, intervalMs);
  }
}

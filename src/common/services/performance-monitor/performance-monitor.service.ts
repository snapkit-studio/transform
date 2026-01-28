import { Injectable } from '@nestjs/common';
import { LoggerService } from '@/logger/logger.service';
import { PerformanceTimer, PerformanceMetrics } from './types';

/**
 * PerformanceMonitorService
 *
 * 리소스 처리 성능 모니터링 서비스
 *
 * 주요 기능:
 * - 처리 시간 측정 (타이머 생성 및 경과 시간 조회)
 * - 장시간 처리 감지 (30초 초과 시 경고)
 * - 성능 메트릭 생성 및 로깅
 *
 * CloudFront 타임아웃 (30초) 방지를 위한 모니터링
 * 모든 리소스 컨트롤러(image, video, audio, document, font)에서 공통으로 사용됨
 */
@Injectable()
export class PerformanceMonitorService {
  constructor(private readonly logger: LoggerService) {}
  /**
   * 장시간 처리 감지 임계값 (ms)
   * CloudFront의 기본 타임아웃이 30초이므로 이를 기준으로 함
   */
  private readonly SLOW_PROCESSING_THRESHOLD = 30000; // 30초

  /**
   * 성능 측정 타이머 시작
   *
   * @returns 타이머 객체 (startTime, getDuration 포함)
   *
   * @example
   * const timer = service.startTimer();
   * // ... 처리 작업 수행
   * const duration = timer.getDuration(); // 경과 시간 (ms)
   */
  startTimer(): PerformanceTimer {
    const timer: PerformanceTimer = {
      startTime: Date.now(),
      getDuration: function (this: PerformanceTimer) {
        return Date.now() - this.startTime;
      },
    };

    return timer;
  }

  /**
   * 장시간 처리 감지
   *
   * 처리 시간이 30초를 초과하면 true 반환
   * CloudFront 타임아웃 위험 감지용
   *
   * @param timer - 성능 타이머
   * @returns 장시간 처리 여부
   */
  checkSlowProcessing(timer: PerformanceTimer): boolean {
    return timer.getDuration() > this.SLOW_PROCESSING_THRESHOLD;
  }

  /**
   * 성능 메트릭 생성
   *
   * @param timer - 성능 타이머
   * @param fetchDuration - 리소스 fetch 시간 (ms)
   * @param transformDuration - 변환 처리 시간 (ms)
   * @param resourceKey - 리소스 키
   * @param resourceSize - 리소스 크기 (bytes, optional)
   * @param format - 출력 포맷 (optional)
   * @returns 성능 메트릭 객체
   */
  getPerformanceMetrics(
    timer: PerformanceTimer,
    fetchDuration: number,
    transformDuration: number,
    resourceKey: string,
    resourceSize?: number,
    format?: string,
  ): PerformanceMetrics {
    return {
      totalDuration: timer.getDuration(),
      fetchDuration,
      transformDuration,
      resourceKey,
      ...(resourceSize && { resourceSize }),
      ...(format && { format }),
    };
  }

  /**
   * 성능 메트릭 로깅
   *
   * 처리 완료 시 성능 정보를 콘솔에 출력
   *
   * @param metrics - 성능 메트릭
   */
  logPerformanceMetrics(metrics: PerformanceMetrics): void {
    this.logger.log('리소스 처리 완료', {
      context: 'PerformanceMonitorService',
      totalDuration: `${metrics.totalDuration}ms`,
      fetchDuration: `${metrics.fetchDuration}ms`,
      transformDuration: `${metrics.transformDuration}ms`,
      resourceKey: metrics.resourceKey,
      ...(metrics.format && { format: metrics.format }),
      ...(metrics.resourceSize && {
        resourceSize: `${(metrics.resourceSize / 1024 / 1024).toFixed(2)}MB`,
      }),
    });
  }
}

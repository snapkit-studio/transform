import { BaseTransformParser, BaseTransformQuery } from '@/common/transform';
import { LottieTransformQuery } from '../../types/lottie-transform.types';
import type { ITransformParser } from '@/common/interfaces/transform-parser.interface';

/**
 * Lottie Transform 파라미터 파서
 *
 * Transform 문자열을 파싱하여 Lottie JSON 변환 파라미터 객체로 변환
 *
 * @example
 * ```typescript
 * const parser = new LottieTransformParser();
 * const params = parser.parse({ transform: 'w:800,h:600,speed:1.5,loop,background:FF0000' });
 * // {
 * //   width: 800,
 * //   height: 600,
 * //   speed: 1.5,
 * //   loop: true,
 * //   background: 'FF0000'
 * // }
 * ```
 */
export class LottieTransformParser
  extends BaseTransformParser<BaseTransformQuery, LottieTransformQuery>
  implements ITransformParser<BaseTransformQuery, LottieTransformQuery>
{
  /**
   * Boolean 옵션 파싱
   * 콜론이 없는 옵션을 처리 (예: loop, autoplay)
   *
   * @param key - 옵션 키
   * @param params - 파싱된 파라미터 객체 (참조로 전달)
   */
  protected parseBooleanOption(
    key: string,
    params: LottieTransformQuery,
  ): void {
    if (key === 'loop') {
      params.loop = true;
    } else if (key === 'autoplay') {
      params.autoplay = true;
    }
  }

  /**
   * 키:값 형식 옵션 파싱
   * 콜론으로 구분된 key:value 옵션을 처리
   *
   * @param key - 옵션 키
   * @param value - 옵션 값
   * @param params - 파싱된 파라미터 객체 (참조로 전달)
   */
  protected parseKeyValueOption(
    key: string,
    value: string,
    params: LottieTransformQuery,
  ): void {
    switch (key) {
      case 'w':
      case 'width':
        this.parseWidth(value, params);
        break;

      case 'h':
      case 'height':
        this.parseHeight(value, params);
        break;

      case 'speed':
        this.parseSpeed(value, params);
        break;

      case 'start':
        this.parseStart(value, params);
        break;

      case 'end':
        this.parseEnd(value, params);
        break;

      case 'background':
        this.parseBackground(value, params);
        break;
    }
  }

  /**
   * Width 파라미터 파싱
   * 양수만 허용
   */
  private parseWidth(value: string, params: LottieTransformQuery): void {
    const width = this.parseInt(value);
    if (width !== undefined && width > 0) {
      params.width = width;
    }
  }

  /**
   * Height 파라미터 파싱
   * 양수만 허용
   */
  private parseHeight(value: string, params: LottieTransformQuery): void {
    const height = this.parseInt(value);
    if (height !== undefined && height > 0) {
      params.height = height;
    }
  }

  /**
   * Speed 파라미터 파싱
   * 0.5 ~ 2.0 범위만 허용
   */
  private parseSpeed(value: string, params: LottieTransformQuery): void {
    const speed = this.parseFloat(value);
    if (speed !== undefined && this.isInRange(speed, 0.5, 2.0)) {
      params.speed = speed;
    }
  }

  /**
   * Start 프레임 파라미터 파싱
   * 0 이상의 정수만 허용
   */
  private parseStart(value: string, params: LottieTransformQuery): void {
    const start = this.parseInt(value);
    if (start !== undefined && start >= 0) {
      params.start = start;
    }
  }

  /**
   * End 프레임 파라미터 파싱
   * 0 이상의 정수만 허용
   */
  private parseEnd(value: string, params: LottieTransformQuery): void {
    const end = this.parseInt(value);
    if (end !== undefined && end >= 0) {
      params.end = end;
    }
  }

  /**
   * Background 파라미터 파싱
   * 16진수 색상 코드만 허용 (3자리 또는 6자리)
   * 예: FFF, FFFFFF, FF0000, ff0000
   */
  private parseBackground(value: string, params: LottieTransformQuery): void {
    // 16진수 색상 코드 검증 (3자리 또는 6자리)
    const hexColorRegex = /^[0-9A-Fa-f]{3}$|^[0-9A-Fa-f]{6}$/;
    if (value && hexColorRegex.test(value)) {
      params.background = value;
    }
  }

  /**
   * 리소스 타입 반환
   * 에러 메시지 및 문서 URL 생성에 사용됨
   */
  protected getResourceType(): string {
    return 'lottie';
  }
}

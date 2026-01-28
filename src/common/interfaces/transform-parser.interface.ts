/**
 * Transform Parser 인터페이스
 *
 * 모든 리소스 타입의 Transform Parser가 구현해야 하는 표준 인터페이스
 * Base Controller에서 제너릭 타입으로 사용
 */
export interface ITransformParser<TQuery, TParams> {
  /**
   * 쿼리 파라미터를 Transform 파라미터로 파싱
   * @param query HTTP 쿼리 파라미터
   * @returns 파싱된 Transform 파라미터
   */
  parse(query: TQuery): TParams;
}

import type {
  StreamingResponse,
  BufferResponse,
} from '@/common/types/resource-processing.types';

/**
 * 리소스 서비스 인터페이스
 * 모든 리소스 서비스가 구현해야 할 메서드
 */
export interface IResourceService {
  /**
   * 원본 리소스 가져오기 (버퍼)
   */
  getOriginalResource(
    storageType: string,
    filePath: string,
  ): Promise<BufferResponse | null>;

  /**
   * 원본 리소스 스트리밍
   */
  getOriginalResourceStream(
    storageType: string,
    filePath: string,
  ): Promise<StreamingResponse>;

  /**
   * 리소스 변환
   */
  transformResource(
    originalBuffer: Buffer,
    transformParams: unknown,
    ...additionalParams: unknown[]
  ): Promise<BufferResponse> | BufferResponse;

  /**
   * Pre-signed URL 생성
   */
  generatePresignedUrl(
    storageType: string,
    filePath: string,
    expiresIn: number,
  ): Promise<string>;
}

import sharp from 'sharp';
import { describe, it } from 'vitest';

/**
 * Sharp 실제 에러 메시지 수집용 테스트
 *
 * 목적: 다양한 시나리오에서 Sharp의 실제 에러 메시지를 수집하여
 *       error-classifier.util.ts의 패턴을 정확하게 작성
 *
 * 실행 방법:
 * 1. skip을 제거하고 각 테스트를 개별 실행
 * 2. 콘솔에 출력되는 실제 에러 메시지 수집
 * 3. 수집된 메시지를 기반으로 패턴 정제
 *
 * 주의: 이 테스트들은 의도적으로 에러를 발생시키므로
 *       정상적인 테스트 실행 시에는 skip됩니다
 */

describe.skip('Sharp 실제 에러 메시지 재현 및 수집', () => {
  describe('WebP 크기 제한 초과', () => {
    it('16383x16383 초과 이미지를 WebP로 변환', async () => {
      try {
        // WebP 최대 크기는 16383x16383
        // 16384x16384로 변환 시도하여 에러 발생
        const largeImage = sharp({
          create: {
            width: 16384,
            height: 16384,
            channels: 3,
            background: { r: 255, g: 255, b: 255 },
          },
        });

        await largeImage.webp().toBuffer();
      } catch (error) {
        console.log('=== WebP 크기 제한 초과 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('Error name:', (error as Error).name);
        console.log('===================================\n');
      }
    });

    it('매우 큰 이미지(20000x20000)를 WebP로 변환', async () => {
      try {
        const veryLargeImage = sharp({
          create: {
            width: 20000,
            height: 20000,
            channels: 3,
            background: { r: 255, g: 255, b: 255 },
          },
        });

        await veryLargeImage.webp().toBuffer();
      } catch (error) {
        console.log('=== WebP 극단적 크기 초과 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });
  });

  describe('AVIF 크기 제한 초과', () => {
    it('매우 큰 이미지를 AVIF로 변환', async () => {
      try {
        const largeImage = sharp({
          create: {
            width: 20000,
            height: 20000,
            channels: 3,
            background: { r: 255, g: 255, b: 255 },
          },
        });

        await largeImage.avif().toBuffer();
      } catch (error) {
        console.log('=== AVIF 크기 제한 초과 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });
  });

  describe('손상된 이미지 처리', () => {
    it('손상된 JPEG 데이터 처리', async () => {
      try {
        // JPEG 시작 마커는 있지만 데이터가 손상됨
        const corruptedJpeg = Buffer.from([
          0xff,
          0xd8, // JPEG 시작 마커
          0xff,
          0xe0, // JFIF 마커
          0x00,
          0x10, // 길이
          ...Array(10).fill(0x00), // 잘못된 데이터
          0xff,
          0xd9, // JPEG 종료 마커 (조기 종료)
        ]);

        await sharp(corruptedJpeg).toBuffer();
      } catch (error) {
        console.log('=== 손상된 JPEG 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });

    it('불완전한 PNG 데이터 처리', async () => {
      try {
        // PNG 시그니처만 있고 나머지 데이터 없음
        const incompletePng = Buffer.from([
          0x89,
          0x50,
          0x4e,
          0x47,
          0x0d,
          0x0a,
          0x1a,
          0x0a, // PNG 시그니처
          // 나머지 데이터 없음
        ]);

        await sharp(incompletePng).toBuffer();
      } catch (error) {
        console.log('=== 불완전한 PNG 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });

    it('잘못된 데이터로 이미지 생성 시도', async () => {
      try {
        const randomData = Buffer.from('this is not an image');
        await sharp(randomData).toBuffer();
      } catch (error) {
        console.log('=== 잘못된 이미지 데이터 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });
  });

  describe('잘못된 파라미터', () => {
    it('음수 width 파라미터', async () => {
      try {
        const image = sharp({
          create: {
            width: 100,
            height: 100,
            channels: 3,
            background: { r: 255, g: 255, b: 255 },
          },
        });

        await image.resize(-100, 100).toBuffer();
      } catch (error) {
        console.log('=== 음수 width 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });

    it('잘못된 quality 값 (범위 초과)', async () => {
      try {
        const image = sharp({
          create: {
            width: 100,
            height: 100,
            channels: 3,
            background: { r: 255, g: 255, b: 255 },
          },
        });

        await image.jpeg({ quality: 101 }).toBuffer();
      } catch (error) {
        console.log('=== 잘못된 quality 값 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });

    it('잘못된 extract 파라미터', async () => {
      try {
        const image = sharp({
          create: {
            width: 100,
            height: 100,
            channels: 3,
            background: { r: 255, g: 255, b: 255 },
          },
        });

        // 이미지 범위를 벗어나는 extract
        await image
          .extract({ left: 50, top: 50, width: 200, height: 200 })
          .toBuffer();
      } catch (error) {
        console.log('=== 잘못된 extract 파라미터 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });
  });

  describe('포맷 변환 실패', () => {
    it('지원하지 않는 입력 포맷', async () => {
      try {
        // BMP 파일 (Sharp이 지원하지 않을 수 있음)
        const bmpHeader = Buffer.from([
          0x42,
          0x4d, // BM
          // ... 불완전한 BMP 헤더
        ]);

        await sharp(bmpHeader).toBuffer();
      } catch (error) {
        console.log('=== 지원하지 않는 포맷 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });
  });

  describe('메모리 관련 (재현 어려움)', () => {
    it.skip('극도로 큰 이미지로 메모리 부족 유발 (주의: 실제 메모리 부족 발생 가능)', async () => {
      try {
        // 주의: 이 테스트는 실제로 메모리를 많이 사용합니다
        // 시스템에 따라 OOM Killer가 작동할 수 있습니다
        const extremelyLargeImage = sharp({
          create: {
            width: 50000,
            height: 50000,
            channels: 4,
            background: { r: 255, g: 255, b: 255, alpha: 1 },
          },
        });

        await extremelyLargeImage.toBuffer();
      } catch (error) {
        console.log('=== 메모리 부족 에러 ===');
        console.log('Error message:', (error as Error).message);
        console.log('===================================\n');
      }
    });
  });
});

/**
 * 수집된 실제 에러 메시지 기록
 *
 * 수집 날짜: 2025-11-22
 * Sharp 버전: v0.33.x
 * 환경: macOS Darwin 25.1.0, Node.js 22.x
 */

/*
=== 수집된 실제 Sharp 에러 메시지 ===

1. WebP/AVIF 크기 제한 초과
   - 16384x16384 이미지 생성 시도: "Input image exceeds pixel limit"
   - 20000x20000 이미지 생성 시도: "Input image exceeds pixel limit"
   - 주의: "Processed image is too large for the WebP format"는 다른 시나리오 (사용자 보고)

2. 손상된 이미지
   - 손상된 JPEG: "Input buffer has corrupt header: VipsJpeg: premature end of JPEG image"
   - 불완전한 PNG: "Input buffer has corrupt header: pngload_buffer: end of stream"
   - 랜덤 데이터: "Input buffer contains unsupported image format"

3. 잘못된 파라미터
   - 음수 width: "Expected positive integer for width but received -100 of type number"
   - 범위 초과 quality: "Expected integer between 1 and 100 for quality but received 101 of type number"
   - 잘못된 extract: "extract_area: bad extract area"

4. 지원하지 않는 포맷
   - BMP 또는 잘못된 데이터: "Input buffer contains unsupported image format"

5. 메모리 부족 (재현 불가)
   - 예상 메시지: "ENOMEM: Cannot allocate memory", "vips__malloc: out of memory"

=== 패턴 정제 결과 ===
- ✅ 입력 픽셀 제한: /Input image exceeds pixel limit/i
- ✅ 출력 포맷 제한: /Processed image.*too large.*(WebP|AVIF)/i
- ✅ 손상된 헤더: /corrupt header|premature end|end of stream/i
- ✅ 지원하지 않는 포맷: /unsupported image format/i
- ✅ 파라미터 에러: /Expected .* but received/i
- ✅ 영역 추출 에러: /bad extract area|extract_area/i
- ✅ 메모리 부족: /ENOMEM|vips.*out of memory|Cannot allocate memory/i
*/

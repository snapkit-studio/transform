import { describe, it, expect } from 'vitest';
import {
  validateExtractPercent,
  convertPercentToPixels,
  type ExtractPercentParams,
} from '../libs/transforms/extract-percent';

describe('validateExtractPercent', () => {
  it('유효한 백분율 값들을 그대로 반환해야 함', () => {
    const input: ExtractPercentParams = {
      x: 10,
      y: 20,
      width: 50,
      height: 60,
    };

    const result = validateExtractPercent(input);

    expect(result).toEqual({
      x: 10,
      y: 20,
      width: 50,
      height: 60,
    });
  });

  it('음수 값들을 0으로 변환해야 함', () => {
    const input: ExtractPercentParams = {
      x: -10,
      y: -5,
      width: -20,
      height: -15,
    };

    const result = validateExtractPercent(input);

    expect(result).toEqual({
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });
  });

  it('100을 초과하는 값들을 100으로 제한해야 함', () => {
    const input: ExtractPercentParams = {
      x: 150,
      y: 120,
      width: 200,
      height: 180,
    };

    const result = validateExtractPercent(input);

    expect(result).toEqual({
      x: 100,
      y: 100,
      width: 0, // x(100) + width가 100을 초과하므로 0으로 조정
      height: 0, // y(100) + height가 100을 초과하므로 0으로 조정
    });
  });

  it('영역이 이미지 경계를 넘을 때 width를 조정해야 함', () => {
    const input: ExtractPercentParams = {
      x: 70,
      y: 30,
      width: 50, // 70 + 50 = 120 > 100
      height: 40,
    };

    const result = validateExtractPercent(input);

    expect(result).toEqual({
      x: 70,
      y: 30,
      width: 30, // 100 - 70 = 30으로 조정
      height: 40,
    });
  });

  it('영역이 이미지 경계를 넘을 때 height를 조정해야 함', () => {
    const input: ExtractPercentParams = {
      x: 20,
      y: 80,
      width: 30,
      height: 40, // 80 + 40 = 120 > 100
    };

    const result = validateExtractPercent(input);

    expect(result).toEqual({
      x: 20,
      y: 80,
      width: 30,
      height: 20, // 100 - 80 = 20으로 조정
    });
  });

  it('width와 height 모두 경계를 넘을 때 둘 다 조정해야 함', () => {
    const input: ExtractPercentParams = {
      x: 70,
      y: 80,
      width: 50, // 70 + 50 = 120 > 100
      height: 40, // 80 + 40 = 120 > 100
    };

    const result = validateExtractPercent(input);

    expect(result).toEqual({
      x: 70,
      y: 80,
      width: 30, // 100 - 70 = 30으로 조정
      height: 20, // 100 - 80 = 20으로 조정
    });
  });

  it('소수점 값들을 올바르게 처리해야 함', () => {
    const input: ExtractPercentParams = {
      x: 25.5,
      y: 33.7,
      width: 40.2,
      height: 50.8,
    };

    const result = validateExtractPercent(input);

    expect(result).toEqual({
      x: 25.5,
      y: 33.7,
      width: 40.2,
      height: 50.8,
    });
  });
});

describe('convertPercentToPixels', () => {
  it('백분율을 픽셀로 올바르게 변환해야 함', () => {
    const extractPercent: ExtractPercentParams = {
      x: 25, // 25%
      y: 50, // 50%
      width: 30, // 30%
      height: 20, // 20%
    };
    const imageWidth = 1000;
    const imageHeight = 800;

    const result = convertPercentToPixels(
      extractPercent,
      imageWidth,
      imageHeight,
    );

    expect(result).toEqual({
      left: 250, // 25% of 1000
      top: 400, // 50% of 800
      width: 300, // 30% of 1000
      height: 160, // 20% of 800
    });
  });

  it('소수점이 있는 경우 반올림해야 함', () => {
    const extractPercent: ExtractPercentParams = {
      x: 33.33, // 33.33%
      y: 16.67, // 16.67%
      width: 25.5, // 25.5%
      height: 12.75, // 12.75%
    };
    const imageWidth = 300;
    const imageHeight = 400;

    const result = convertPercentToPixels(
      extractPercent,
      imageWidth,
      imageHeight,
    );

    expect(result).toEqual({
      left: 100, // Math.round(33.33% of 300) = Math.round(99.99) = 100
      top: 67, // Math.round(16.67% of 400) = Math.round(66.68) = 67
      width: 77, // Math.round(25.5% of 300) = Math.round(76.5) = 77
      height: 51, // Math.round(12.75% of 400) = Math.round(51) = 51
    });
  });

  it('0% 값들을 올바르게 처리해야 함', () => {
    const extractPercent: ExtractPercentParams = {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    };
    const imageWidth = 1920;
    const imageHeight = 1080;

    const result = convertPercentToPixels(
      extractPercent,
      imageWidth,
      imageHeight,
    );

    expect(result).toEqual({
      left: 0,
      top: 0,
      width: 0,
      height: 0,
    });
  });

  it('100% 값들을 올바르게 처리해야 함', () => {
    const extractPercent: ExtractPercentParams = {
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    };
    const imageWidth = 800;
    const imageHeight = 600;

    const result = convertPercentToPixels(
      extractPercent,
      imageWidth,
      imageHeight,
    );

    expect(result).toEqual({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
    });
  });

  it('작은 이미지 크기에서도 올바르게 작동해야 함', () => {
    const extractPercent: ExtractPercentParams = {
      x: 50,
      y: 25,
      width: 25,
      height: 50,
    };
    const imageWidth = 10;
    const imageHeight = 8;

    const result = convertPercentToPixels(
      extractPercent,
      imageWidth,
      imageHeight,
    );

    expect(result).toEqual({
      left: 5, // 50% of 10
      top: 2, // 25% of 8
      width: 3, // Math.round(25% of 10) = Math.round(2.5) = 3
      height: 4, // 50% of 8
    });
  });
});

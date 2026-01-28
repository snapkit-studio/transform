import { describe, it, expect } from 'vitest';
import { BaseTransformParser } from '../base-transform-parser';
import { TransformValidationException } from '@/common/exceptions/transform-validation.exception';
import { TransformErrorCode } from '@/common/exceptions/transform-validation.exception';
import { BaseTransformParams } from '../transform.types';

// 테스트용 인터페이스
interface TestTransformParams extends BaseTransformParams {
  testNumber?: number;
  testEnum?: string;
  testFloat?: number;
}

// 테스트용 구체 클래스
class TestTransformParser extends BaseTransformParser<
  { transform?: string },
  TestTransformParams
> {
  protected parseBooleanOption(): void {
    // 테스트용 빈 구현
  }

  protected parseKeyValueOption(
    key: string,
    value: string,
    params: TestTransformParams,
  ): void {
    switch (key) {
      case 'testNumber':
        {
          const num = this.parseInt(value, { strict: true, parameter: key });
          if (num !== undefined) {
            params.testNumber = num;
          }
        }
        break;
      case 'testEnum':
        if (this.isAllowedValue(value, ['option1', 'option2', 'option3'])) {
          params.testEnum = value;
        } else {
          this.throwEnumError(key, value, ['option1', 'option2', 'option3']);
        }
        break;
      case 'testFloat':
        {
          const float = this.parseFloat(value, {
            strict: true,
            parameter: key,
          });
          if (float !== undefined) {
            params.testFloat = float;
          }
        }
        break;
    }
  }

  protected getResourceType(): string {
    return 'test';
  }
}

describe('BaseTransformParser 에러 메서드', () => {
  const parser = new TestTransformParser();

  describe('throwParsingError', () => {
    it('숫자 파싱 실패 시 INVALID_PARAMETER_TYPE 에러를 던져야 함', () => {
      expect(() => {
        parser.parse({ transform: 'testNumber:abc' });
      }).toThrow(TransformValidationException);

      try {
        parser.parse({ transform: 'testNumber:abc' });
      } catch (error) {
        expect(error).toBeInstanceOf(TransformValidationException);
        const exception = error as TransformValidationException;
        expect(exception.errorCode).toBe(
          TransformErrorCode.INVALID_PARAMETER_TYPE,
        );
        expect(exception.details.parameter).toBe('testNumber');
        expect(exception.details.value).toBe('abc');
        expect(exception.message).toContain('not a valid number');
      }
    });

    it('실수 파싱 실패 시 INVALID_PARAMETER_TYPE 에러를 던져야 함', () => {
      expect(() => {
        parser.parse({ transform: 'testFloat:invalid' });
      }).toThrow(TransformValidationException);

      try {
        parser.parse({ transform: 'testFloat:invalid' });
      } catch (error) {
        expect(error).toBeInstanceOf(TransformValidationException);
        const exception = error as TransformValidationException;
        expect(exception.errorCode).toBe(
          TransformErrorCode.INVALID_PARAMETER_TYPE,
        );
        expect(exception.details.parameter).toBe('testFloat');
        expect(exception.details.value).toBe('invalid');
      }
    });
  });

  describe('throwEnumError', () => {
    it('허용되지 않은 enum 값일 때 INVALID_ENUM_VALUE 에러를 던져야 함', () => {
      expect(() => {
        parser.parse({ transform: 'testEnum:invalid' });
      }).toThrow(TransformValidationException);

      try {
        parser.parse({ transform: 'testEnum:invalid' });
      } catch (error) {
        expect(error).toBeInstanceOf(TransformValidationException);
        const exception = error as TransformValidationException;
        expect(exception.errorCode).toBe(TransformErrorCode.INVALID_ENUM_VALUE);
        expect(exception.details.parameter).toBe('testEnum');
        expect(exception.details.value).toBe('invalid');
        expect(exception.details.allowedValues).toEqual([
          'option1',
          'option2',
          'option3',
        ]);
        expect(exception.details.suggestion).toContain('Try testEnum:option1');
      }
    });

    it('허용된 enum 값일 때는 정상 파싱되어야 함', () => {
      const result = parser.parse({ transform: 'testEnum:option1' });
      expect(result.testEnum).toBe('option1');
    });
  });

  describe('parseInt strict mode', () => {
    it('strict mode가 false일 때는 에러를 던지지 않고 undefined를 반환해야 함', () => {
      // BaseTransformParser를 직접 테스트하기 위한 클래스
      interface NonStrictTestParams extends BaseTransformParams {
        testNumber?: number;
      }

      class NonStrictParser extends BaseTransformParser<
        { transform?: string },
        NonStrictTestParams
      > {
        protected parseBooleanOption(): void {}
        protected parseKeyValueOption(
          key: string,
          value: string,
          params: NonStrictTestParams,
        ): void {
          if (key === 'testNumber') {
            const num = this.parseInt(value); // strict mode 없음 (default false)
            if (num !== undefined) {
              params.testNumber = num;
            }
          }
        }
        protected getResourceType(): string {
          return 'test';
        }
      }

      const nonStrictParser = new NonStrictParser();
      const result = nonStrictParser.parse({ transform: 'testNumber:abc' });

      // 에러가 발생하지 않아야 함
      expect(result.testNumber).toBeUndefined();
    });

    it('strict mode가 true일 때는 에러를 던져야 함', () => {
      expect(() => {
        parser.parse({ transform: 'testNumber:abc' });
      }).toThrow(TransformValidationException);
    });
  });

  describe('parseFloat strict mode', () => {
    it('strict mode가 false일 때는 에러를 던지지 않고 undefined를 반환해야 함', () => {
      interface NonStrictFloatParams extends BaseTransformParams {
        testFloat?: number;
      }

      class NonStrictParser extends BaseTransformParser<
        { transform?: string },
        NonStrictFloatParams
      > {
        protected parseBooleanOption(): void {}
        protected parseKeyValueOption(
          key: string,
          value: string,
          params: NonStrictFloatParams,
        ): void {
          if (key === 'testFloat') {
            const float = this.parseFloat(value); // strict mode 없음
            if (float !== undefined) {
              params.testFloat = float;
            }
          }
        }
        protected getResourceType(): string {
          return 'test';
        }
      }

      const nonStrictParser = new NonStrictParser();
      const result = nonStrictParser.parse({ transform: 'testFloat:invalid' });

      expect(result.testFloat).toBeUndefined();
    });

    it('strict mode가 true일 때는 에러를 던져야 함', () => {
      expect(() => {
        parser.parse({ transform: 'testFloat:invalid' });
      }).toThrow(TransformValidationException);
    });
  });

  describe('getDocsUrl', () => {
    it('올바른 문서 URL을 생성해야 함', () => {
      try {
        parser.parse({ transform: 'testNumber:abc' });
      } catch (error) {
        const exception = error as TransformValidationException;
        expect(exception.details.docsUrl).toBe(
          'https://docs.example.com/transform/test/testNumber',
        );
      }
    });
  });

  describe('복합 파라미터 파싱', () => {
    it('여러 파라미터를 동시에 파싱해야 함', () => {
      const result = parser.parse({
        transform: 'testNumber:42,testEnum:option2',
      });

      expect(result.testNumber).toBe(42);
      expect(result.testEnum).toBe('option2');
    });

    it('일부 파라미터만 에러가 있을 때 첫 번째 에러를 던져야 함', () => {
      expect(() => {
        parser.parse({ transform: 'testNumber:abc,testEnum:option1' });
      }).toThrow(TransformValidationException);

      try {
        parser.parse({ transform: 'testNumber:abc,testEnum:option1' });
      } catch (error) {
        const exception = error as TransformValidationException;
        expect(exception.details.parameter).toBe('testNumber');
      }
    });
  });
});

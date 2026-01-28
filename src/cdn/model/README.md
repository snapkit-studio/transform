# Model Transform (비활성화됨)

## ⏸️ 현재 상태

**비활성화** - 파싱 로직만 구현됨, 실제 변환 기능 없음

이 모듈은 3D 모델 파일 변환을 위해 설계되었으나, 현재 다음 이유로 비활성화 상태입니다:

1. **구현 미완성**: 변환 로직이 구현되지 않음
2. **라이브러리 미선정**: Three.js 또는 gltf-transform 중 선택 필요
3. **우선순위**: 실제 사용 사례가 없어 우선순위 낮음

## 📁 현재 파일 구조

```
src/cdn/model/
├── model.controller.ts       ✅ 라우팅 구현 완료
├── model.service.ts           ❌ 변환 로직 미구현 (원본 반환만)
├── model.module.ts            ✅ 모듈 구조 완성
├── types/
│   └── model-transform.types.ts  ✅ 타입 정의 완성
└── libs/
    └── parsers/
        └── model-transform-parser.ts  ✅ 파라미터 파싱 완료
```

## 🎯 설계된 기능 (미구현)

### 지원 예정 포맷

- **입력**: GLTF, GLB, OBJ, MTL
- **출력**: GLTF, GLB, OBJ, USDZ

### 설계된 변환 파라미터

```typescript
interface ModelTransformParams {
  // 포맷 변환
  format?: 'gltf' | 'glb' | 'obj' | 'usdz';

  // 최적화
  optimize?: boolean;
  compress?: boolean;
  decimation?: number; // 0.0 ~ 1.0 (폴리곤 감소 비율)

  // 텍스처
  textureSize?: number;
  textureFormat?: 'jpeg' | 'png' | 'webp';
  textureQuality?: number;

  // 변환
  scale?: number;
  center?: boolean;
  animations?: 'keep' | 'remove';

  // 썸네일
  thumbnail?: boolean;
  cameraAngle?: 'front' | 'top' | 'side' | 'iso';
  backgroundColor?: string;
}
```

## 🔧 향후 활성화 계획

### Phase 1: 라이브러리 선정 및 통합

1. **라이브러리 평가**
   - Three.js: 3D 렌더링 및 로딩
   - gltf-transform: GLTF 최적화 및 변환
   - sharp: 썸네일 렌더링

2. **의존성 추가**
   ```bash
   pnpm add three @gltf-transform/core @gltf-transform/extensions
   ```

### Phase 2: 변환 로직 구현

1. **model.service.ts** 완성
   - 포맷 변환 로직
   - 최적화 알고리즘
   - 텍스처 처리

2. **썸네일 생성** 구현
   - Three.js 오프스크린 렌더링
   - 카메라 각도 설정
   - 배경 처리

### Phase 3: 테스트 및 검증

1. **단위 테스트** 작성
   - 파라미터 파싱 테스트
   - 변환 로직 테스트

2. **통합 테스트** 작성
   - 실제 3D 모델 파일 변환
   - 성능 벤치마크

3. **E2E 테스트**
   - S3 → 변환 → 응답 전체 플로우

### Phase 4: 활성화

1. **cdn.module.ts** 수정

   ```typescript
   imports: [
     // ...
     ModelModule, // ← 주석 제거
   ];
   ```

2. **문서화** 업데이트
   - CDN_TRANSFORM_REFERENCE.md에 Model 섹션 추가
   - 사용 예시 작성

## 📚 참고 자료

### 라이브러리

- [Three.js](https://threejs.org/) - 3D 렌더링
- [gltf-transform](https://gltf-transform.donmccurdy.com/) - GLTF 최적화
- [glTF 2.0 Specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)

### 유사 서비스

- [Cloudinary 3D](https://cloudinary.com/documentation/3d_models)
- [Vercel OG Image](https://vercel.com/docs/functions/edge-functions/og-image-generation)

## ⚠️ 비활성화 이유

1. **실제 수요 없음**: 3D 모델 변환 요청이 없음
2. **리소스 집약적**: Three.js + 렌더링은 CPU/메모리 사용량 높음
3. **복잡도**: 다른 리소스 타입보다 구현 복잡도가 훨씬 높음
4. **우선순위**: Image, Video, Audio가 더 중요

## 🚀 재활성화 조건

다음 조건이 충족되면 재활성화를 고려합니다:

1. ✅ **비즈니스 요구사항**: 3D 모델 변환이 필요한 명확한 사용 사례 발생
2. ✅ **리소스 확보**: 전용 워커 또는 별도 서비스로 분리 가능
3. ✅ **개발 리소스**: 구현 및 테스트에 최소 1-2주 투자 가능
4. ✅ **성능 검증**: 변환 시간 및 리소스 사용량 벤치마크 완료

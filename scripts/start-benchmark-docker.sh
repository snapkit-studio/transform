#!/bin/bash

# Docker 기반 벤치마크 환경 시작 스크립트

set -e

echo "🚀 Starting benchmark Docker environment..."
echo ""

# 기존 컨테이너 정리
echo "🧹 Cleaning up existing containers..."
docker-compose -f docker-compose.benchmark.yml down 2>/dev/null || true

# 이미지 빌드 및 컨테이너 시작
echo "🔨 Building image and starting containers..."
docker-compose -f docker-compose.benchmark.yml up -d --build

# 헬스체크 대기
echo "⏳ Waiting for service to be healthy..."
timeout 60 bash -c 'until curl -f http://localhost:3000/health 2>/dev/null; do sleep 2; done' || {
  echo "❌ Failed to start benchmark environment"
  echo ""
  echo "Check logs with:"
  echo "  docker-compose -f docker-compose.benchmark.yml logs asset-transform"
  exit 1
}

echo ""
echo "✅ Benchmark environment is ready!"
echo ""
echo "📍 Service URL: http://localhost:3000"
echo "📊 System Info:"
docker stats --no-stream asset-transform-benchmark | tail -n 1
echo ""
echo "📝 Available commands:"
echo "  pnpm benchmark:docker    - Run load tests against Docker"
echo "  pnpm docker:benchmark:logs - View container logs"
echo "  pnpm docker:benchmark:down - Stop containers"
echo ""

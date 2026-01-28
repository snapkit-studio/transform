#!/bin/bash
set -e
exec > >(tee /var/log/user-data.log) 2>&1

echo "=== Asset-Transform 컨테이너 시작 ==="

cd /home/ubuntu

# ============================================================
# Docker Compose 보안 업그레이드 (CVE-2025-62725)
# ============================================================
echo "=== Docker Compose Security Check (CVE-2025-62725) ==="

# 필수 버전 정의
REQUIRED_VERSION="2.40.3"

# 버전 비교 함수
version_ge() {
    # $1 >= $2 인지 확인
    printf '%s\n%s\n' "$2" "$1" | sort -V -C
}

# Docker Compose 업그레이드 함수
upgrade_docker_compose() {
    local compose_version="v2.40.3"
    local compose_url="https://github.com/docker/compose/releases/download/${compose_version}/docker-compose-linux-x86_64"
    local temp_dir="/tmp/docker-compose-upgrade"

    echo "⬆️  Docker Compose 업그레이드 시작 (목표: ${compose_version})"

    # 임시 디렉터리 생성
    mkdir -p "$temp_dir"

    # 다운로드 (재시도 3회)
    echo "📥 Docker Compose 다운로드 중..."
    if ! curl -L "$compose_url" -o "$temp_dir/docker-compose" --retry 3 --retry-delay 5 --connect-timeout 10; then
        echo "❌ Docker Compose 다운로드 실패"
        rm -rf "$temp_dir"
        return 1
    fi

    # 실행 권한 부여
    chmod +x "$temp_dir/docker-compose"

    # 다운로드된 버전 검증
    local downloaded_version=$("$temp_dir/docker-compose" version --short 2>/dev/null || echo "0.0.0")
    echo "🔍 다운로드된 버전: v$downloaded_version"

    if ! version_ge "$downloaded_version" "$REQUIRED_VERSION"; then
        echo "❌ 다운로드된 버전이 요구사항 미충족 (필요: v$REQUIRED_VERSION)"
        rm -rf "$temp_dir"
        return 1
    fi

    # 기존 버전 백업 (있는 경우)
    if command -v docker-compose &> /dev/null; then
        local compose_path=$(which docker-compose)
        echo "💾 기존 Docker Compose 백업: ${compose_path}.backup"
        cp "$compose_path" "${compose_path}.backup" 2>/dev/null || true
    fi

    # 새 버전 설치
    echo "📦 Docker Compose 설치 중..."
    mv "$temp_dir/docker-compose" /usr/local/bin/docker-compose

    # 설치 검증
    local installed_version=$(docker-compose version --short 2>/dev/null || echo "0.0.0")
    if ! version_ge "$installed_version" "$REQUIRED_VERSION"; then
        echo "❌ 설치 검증 실패"
        rm -rf "$temp_dir"
        return 1
    fi

    echo "✅ Docker Compose 업그레이드 완료: v$installed_version"

    # 정리
    rm -rf "$temp_dir"
    return 0
}

# 현재 Docker Compose 버전 확인
if command -v docker-compose &> /dev/null; then
    CURRENT_VERSION=$(docker-compose version --short 2>/dev/null || echo "0.0.0")
    echo "🔍 현재 Docker Compose 버전: v$CURRENT_VERSION"
else
    CURRENT_VERSION="0.0.0"
    echo "⚠️  Docker Compose가 설치되어 있지 않음"
fi

# 버전 체크 및 업그레이드
if ! version_ge "$CURRENT_VERSION" "$REQUIRED_VERSION"; then
    echo "⚠️  Docker Compose 버전이 보안 요구사항 미충족"
    echo "   현재: v$CURRENT_VERSION"
    echo "   필요: v$REQUIRED_VERSION 이상"

    if upgrade_docker_compose; then
        echo "✅ Docker Compose 보안 업그레이드 성공"
    else
        echo "❌ Docker Compose 업그레이드 실패"
        echo "⚠️  SECURITY WARNING: CVE-2025-62725 취약 버전(v$CURRENT_VERSION) 사용 중"
        echo "   이 인스턴스는 가능한 빨리 종료하고 재생성이 필요합니다"
        echo "SECURITY_WARNING: CVE-2025-62725 vulnerable Docker Compose v$CURRENT_VERSION in use"
        # 스크립트는 계속 진행 (서비스 가용성 우선)
    fi
else
    echo "✅ Docker Compose 버전이 보안 요구사항 충족: v$CURRENT_VERSION"
fi

echo "=== Docker Compose Security Check Complete ==="
echo ""
# ============================================================

# ECR 로그인
aws ecr get-login-password --region {{AWS_REGION}} | \
  docker login --username AWS --password-stdin {{ECR_REGISTRY}}

# docker-compose.yml 생성
cat > docker-compose.yml << 'COMPOSE_EOF'
services:
  snapkit-asset-transform:
    image: ${SNAPKIT_ASSET_TRANSFORM_IMAGE}
    ports:
      - '${CONTAINER_PORT:-80}:80'
    volumes:
      - .env:/app/apps/asset-transform/.env
    networks:
      - snapkit-network
    restart: unless-stopped

networks:
  snapkit-network:
    driver: bridge
COMPOSE_EOF

# .env 파일 생성
cat > .env << 'ENV_EOF'
PORT={{PORT}}
POSTGRES_URL={{POSTGRES_URL}}
REDIS_URL={{REDIS_URL}}
REDIS_PW={{REDIS_PW}}
ENVIRONMENT=production
AWS_CREDENTIAL_ACCESS_KEY={{AWS_CREDENTIAL_ACCESS_KEY}}
AWS_CREDENTIAL_SECRET_ACCESS_KEY={{AWS_CREDENTIAL_SECRET_ACCESS_KEY}}
AWS_S3_REGION={{AWS_S3_REGION}}
AWS_S3_BUCKET={{AWS_S3_BUCKET}}
AWS_S3_CDN_URL={{AWS_S3_CDN_URL}}
AWS_ROUTE53_ZONE_ID={{AWS_ROUTE53_ZONE_ID}}
AWS_ACCOUNT_ID={{AWS_ACCOUNT_ID}}
AWS_CF_CDN_DISTRIBUTION_ID={{AWS_CF_CDN_DISTRIBUTION_ID}}
SENTRY_DSN={{ASSET_TRANSFORM_SENTRY_DSN}}
SENTRY_AUTH_TOKEN={{SENTRY_AUTH_TOKEN}}
SENTRY_RELEASE={{SENTRY_RELEASE}}
IP_BLACKLIST={{IP_BLACKLIST}}
IP_WHITELIST={{IP_WHITELIST}}
SNAPKIT_ASSET_TRANSFORM_IMAGE={{SNAPKIT_ASSET_TRANSFORM_IMAGE}}
CONTAINER_PORT=80
ENV_EOF

# 권한 설정
chown -R ubuntu:ubuntu /home/ubuntu
chmod 600 .env

# 컨테이너 시작
docker-compose pull
docker-compose -p asset-transform-green up -d

# 헬스체크
for i in {1..30}; do
    if curl -f http://localhost:80/health; then
        echo "✅ 컨테이너 정상 시작"
        exit 0
    fi
    sleep 2
done

echo "❌ 컨테이너 헬스체크 실패"
exit 1

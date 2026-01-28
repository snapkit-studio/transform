#!/bin/bash

###############################################################################
# CloudWatch Agent 설치 및 설정 스크립트
#
# 사용법:
#   sudo bash scripts/setup-cloudwatch-agent.sh
#
# 작업 내용:
#   1. CloudWatch Agent 다운로드 및 설치
#   2. 설정 파일 복사
#   3. Agent 시작 및 자동 시작 설정
###############################################################################

set -e  # 에러 발생 시 스크립트 중단

# 색상 출력
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}================================================${NC}"
echo -e "${GREEN}  CloudWatch Agent 설치 스크립트${NC}"
echo -e "${GREEN}================================================${NC}\n"

# Root 권한 확인
if [[ $EUID -ne 0 ]]; then
   echo -e "${RED}이 스크립트는 root 권한으로 실행해야 합니다.${NC}"
   echo "다시 실행: sudo bash $0"
   exit 1
fi

# 현재 디렉토리 확인
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo -e "${YELLOW}프로젝트 루트:${NC} $PROJECT_ROOT"
echo ""

# 1. CloudWatch Agent 다운로드ㅁ
echo -e "${GREEN}[1/5]${NC} CloudWatch Agent 다운로드 중..."
cd /tmp
if [ ! -f "amazon-cloudwatch-agent.deb" ]; then
    wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
fi
echo -e "${GREEN}✓${NC} 다운로드 완료\n"

# 2. CloudWatch Agent 설치
echo -e "${GREEN}[2/5]${NC} CloudWatch Agent 설치 중..."
dpkg -i -E amazon-cloudwatch-agent.deb
echo -e "${GREEN}✓${NC} 설치 완료\n"

# 3. 설정 파일 복사
echo -e "${GREEN}[3/5]${NC} 설정 파일 복사 중..."
CONFIG_SRC="$PROJECT_ROOT/config/cloudwatch-agent-config.json"
CONFIG_DEST="/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json"

if [ ! -f "$CONFIG_SRC" ]; then
    echo -e "${RED}✗${NC} 설정 파일을 찾을 수 없습니다: $CONFIG_SRC"
    exit 1
fi

cp "$CONFIG_SRC" "$CONFIG_DEST"
echo -e "${GREEN}✓${NC} 설정 파일 복사 완료: $CONFIG_DEST\n"

# 4. CloudWatch Agent 설정 적용 및 시작
echo -e "${GREEN}[4/5]${NC} CloudWatch Agent 시작 중..."
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
    -a fetch-config \
    -m ec2 \
    -s \
    -c file:$CONFIG_DEST

echo -e "${GREEN}✓${NC} CloudWatch Agent 시작 완료\n"

# 5. 상태 확인
echo -e "${GREEN}[5/5]${NC} 상태 확인 중..."
sleep 3
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
    -m ec2 \
    -a query

echo ""
echo -e "${GREEN}================================================${NC}"
echo -e "${GREEN}  설치 완료!${NC}"
echo -e "${GREEN}================================================${NC}"
echo ""
echo -e "${YELLOW}다음 단계:${NC}"
echo "1. PM2 메트릭 수집 cron 설정:"
echo "   ${GREEN}crontab -e${NC}"
echo "   다음 라인 추가:"
echo "   ${GREEN}*/1 * * * * cd $PROJECT_ROOT && /usr/bin/node scripts/cloudwatch-pm2-metrics.js >> /var/log/pm2-metrics.log 2>&1${NC}"
echo ""
echo "2. CloudWatch 대시보드에서 메트릭 확인:"
echo "   ${GREEN}https://console.aws.amazon.com/cloudwatch/${NC}"
echo ""

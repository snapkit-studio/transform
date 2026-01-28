#!/bin/bash

###############################################################################
# CloudWatch Alarms 설정 스크립트
#
# 사용법:
#   bash scripts/setup-cloudwatch-alarms.sh [SNS_TOPIC_ARN]
#
# 작업 내용:
#   1. SNS Topic 생성 (선택사항)
#   2. CloudWatch Alarms 생성
#      - CPU 높은 사용률
#      - 메모리 높은 사용률
#      - PM2 프로세스 다운
#      - 디스크 사용률
#
# 예시:
#   bash scripts/setup-cloudwatch-alarms.sh arn:aws:sns:ap-northeast-2:123456789:snapkit-asset-transform-alerts
###############################################################################

set -e

# 색상 출력
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}================================================${NC}"
echo -e "${GREEN}  CloudWatch Alarms 설정 스크립트${NC}"
echo -e "${GREEN}================================================${NC}\n"

# AWS CLI 확인
if ! command -v aws &> /dev/null; then
    echo -e "${RED}AWS CLI가 설치되어 있지 않습니다.${NC}"
    echo "설치: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html"
    exit 1
fi

# 리전 설정
AWS_REGION="${AWS_REGION:-ap-northeast-2}"
echo -e "${YELLOW}AWS Region:${NC} $AWS_REGION"

# SNS Topic ARN (파라미터 또는 새로 생성)
SNS_TOPIC_ARN="$1"

if [ -z "$SNS_TOPIC_ARN" ]; then
    echo -e "${YELLOW}SNS Topic ARN이 제공되지 않았습니다. 새로 생성하시겠습니까? (y/n)${NC}"
    read -r CREATE_SNS

    if [ "$CREATE_SNS" = "y" ]; then
        TOPIC_NAME="snapkit-asset-transform-alerts"
        echo -e "${GREEN}[SNS]${NC} Topic 생성 중: $TOPIC_NAME"

        SNS_TOPIC_ARN=$(aws sns create-topic \
            --name "$TOPIC_NAME" \
            --region "$AWS_REGION" \
            --query 'TopicArn' \
            --output text)

        echo -e "${GREEN}✓${NC} SNS Topic 생성 완료: $SNS_TOPIC_ARN"
        echo ""
        echo -e "${YELLOW}Email 구독을 추가하려면:${NC}"
        echo -e "  ${GREEN}aws sns subscribe --topic-arn $SNS_TOPIC_ARN --protocol email --notification-endpoint your@email.com${NC}"
        echo ""
    else
        echo -e "${RED}SNS Topic ARN이 필요합니다. 종료합니다.${NC}"
        exit 1
    fi
fi

echo -e "${YELLOW}SNS Topic ARN:${NC} $SNS_TOPIC_ARN"
echo ""

# Alarm 생성 함수
create_alarm() {
    local ALARM_NAME=$1
    local METRIC_NAME=$2
    local NAMESPACE=$3
    local STATISTIC=$4
    local THRESHOLD=$5
    local COMPARISON_OPERATOR=$6
    local EVALUATION_PERIODS=$7
    local DESCRIPTION=$8

    echo -e "${GREEN}[Alarm]${NC} 생성 중: $ALARM_NAME"

    aws cloudwatch put-metric-alarm \
        --alarm-name "$ALARM_NAME" \
        --alarm-description "$DESCRIPTION" \
        --metric-name "$METRIC_NAME" \
        --namespace "$NAMESPACE" \
        --statistic "$STATISTIC" \
        --period 60 \
        --evaluation-periods "$EVALUATION_PERIODS" \
        --threshold "$THRESHOLD" \
        --comparison-operator "$COMPARISON_OPERATOR" \
        --alarm-actions "$SNS_TOPIC_ARN" \
        --region "$AWS_REGION"

    echo -e "${GREEN}✓${NC} 생성 완료: $ALARM_NAME\n"
}

# 1. EC2 CPU 높은 사용률
create_alarm \
    "ImageProxy-HighCPU" \
    "CPU_IDLE" \
    "Snapkit/EC2" \
    "Average" \
    20 \
    "LessThanThreshold" \
    5 \
    "EC2 CPU 사용률이 80% 이상 5분 지속"

# 2. EC2 메모리 높은 사용률
create_alarm \
    "ImageProxy-HighMemory" \
    "MEM_USED" \
    "Snapkit/EC2" \
    "Average" \
    90 \
    "GreaterThanThreshold" \
    5 \
    "EC2 메모리 사용률이 90% 이상 5분 지속"

# 3. PM2 프로세스 다운
create_alarm \
    "ImageProxy-ProcessDown" \
    "OnlineProcessCount" \
    "Snapkit/ImageProxy" \
    "Minimum" \
    2 \
    "LessThanThreshold" \
    2 \
    "PM2 온라인 프로세스가 2개 미만으로 2분 지속"

# 4. 디스크 사용률
create_alarm \
    "ImageProxy-HighDisk" \
    "DISK_USED" \
    "Snapkit/EC2" \
    "Average" \
    80 \
    "GreaterThanThreshold" \
    3 \
    "디스크 사용률이 80% 이상 3분 지속"

# 5. PM2 높은 재시작 횟수
create_alarm \
    "ImageProxy-HighRestarts" \
    "ProcessRestarts" \
    "Snapkit/ImageProxy" \
    "Maximum" \
    10 \
    "GreaterThanThreshold" \
    1 \
    "PM2 프로세스 재시작 횟수가 10회 초과"

echo -e "${GREEN}================================================${NC}"
echo -e "${GREEN}  Alarm 설정 완료!${NC}"
echo -e "${GREEN}================================================${NC}"
echo ""
echo -e "${YELLOW}다음 단계:${NC}"
echo "1. SNS Email 구독 설정 (아직 안 했다면):"
echo "   ${GREEN}aws sns subscribe --topic-arn $SNS_TOPIC_ARN --protocol email --notification-endpoint your@email.com --region $AWS_REGION${NC}"
echo ""
echo "2. Slack 연동 (Lambda 함수 사용):"
echo "   ${GREEN}scripts/sns-to-slack-lambda.js${NC} 참고"
echo ""
echo "3. CloudWatch Console에서 Alarms 확인:"
echo "   ${GREEN}https://console.aws.amazon.com/cloudwatch/home?region=$AWS_REGION#alarmsV2:${NC}"
echo ""

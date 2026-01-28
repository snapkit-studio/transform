# AWS CloudWatch 모니터링 가이드

## 목차

1. [개요](#개요)
2. [아키텍처](#아키텍처)
3. [설치 및 설정](#설치-및-설정)
4. [모니터링 메트릭](#모니터링-메트릭)
5. [대시보드 사용법](#대시보드-사용법)
6. [알림 설정](#알림-설정)
7. [문제 해결](#문제-해결)
8. [비용 관리](#비용-관리)

---

## 개요

Snapkit Asset Transform는 AWS CloudWatch를 사용하여 여러 EC2 인스턴스의 통합 모니터링을 제공합니다.

### 주요 기능

- ✅ **멀티 인스턴스 통합 대시보드** - 모든 EC2를 한눈에 확인
- ✅ **PM2 프로세스 모니터링** - CPU, 메모리, 재시작 횟수 추적
- ✅ **실시간 알림** - Slack/Email로 즉각 통지
- ✅ **로그 통합 분석** - CloudWatch Logs Insights

### 수집 메트릭

- **시스템 메트릭**: CPU, 메모리, 디스크, 네트워크 (CloudWatch Agent)
- **PM2 메트릭**: 프로세스 개수, CPU, 메모리, 상태, 재시작 (커스텀)
- **애플리케이션 로그**: 에러 로그, 일반 로그

---

## 아키텍처

```
┌─────────────────────────────────────────────────────────────┐
│                         EC2 Instance #1                      │
│  ┌──────────────┐  ┌────────────────────┐  ┌─────────────┐ │
│  │ PM2 Cluster  │  │ CloudWatch Agent   │  │ Cron Job    │ │
│  │ - Process 1  │  │ - System Metrics   │  │ (Every 1min)│ │
│  │ - Process 2  │  │ - Logs Collection  │  └──────┬──────┘ │
│  └──────┬───────┘  └──────┬─────────────┘         │        │
│         │                 │                        │        │
└─────────┼─────────────────┼────────────────────────┼────────┘
          │                 │                        │
          │         ┌───────▼────────────────────────▼────────┐
          │         │     AWS CloudWatch                       │
          │         │  ┌──────────────┐  ┌─────────────────┐  │
          │         │  │   Metrics    │  │      Logs       │  │
          │         │  │ - PM2/*      │  │ - error.log     │  │
          │         │  │ - Snapkit/*  │  │ - app.log       │  │
          │         │  └──────┬───────┘  └────────┬────────┘  │
          │         │         │                   │           │
          │         │  ┌──────▼───────────────────▼────────┐  │
          │         │  │        Dashboard & Alarms        │  │
          │         │  └──────────────┬──────────────────┘  │
          │         └─────────────────┼─────────────────────┘
          │                           │
          │                   ┌───────▼────────┐
          │                   │   SNS Topic    │
          │                   └───────┬────────┘
          │                           │
          │                   ┌───────▼────────┐
          │                   │ Lambda + Slack │
          │                   └────────────────┘
```

---

## 설치 및 설정

### 사전 요구사항

1. **AWS CLI 설치 및 설정**

   ```bash
   aws configure
   # AWS Access Key ID, Secret Access Key, Region 입력
   ```

2. **IAM 권한 설정**

   ```bash
   # IAM 역할에 정책 연결
   aws iam attach-role-policy \
     --role-name your-ec2-role \
     --policy-arn arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy

   # 또는 커스텀 정책 사용
   aws iam put-role-policy \
     --role-name your-ec2-role \
     --policy-name CloudWatchCustomPolicy \
     --policy-document file://config/iam-cloudwatch-policy.json
   ```

### Step 1: 의존성 설치

```bash
cd apps/asset-transform

# NPM 의존성 설치
pnpm install

# 스크립트 실행 권한 부여
chmod +x scripts/*.sh
chmod +x scripts/*.js
```

### Step 2: CloudWatch Agent 설치

**각 EC2 인스턴스에서 실행:**

```bash
# 설정 파일 확인 및 수정
# apps/asset-transform/config/cloudwatch-agent-config.json
# - 로그 파일 경로 확인
# - 네임스페이스 확인

# Agent 설치 및 시작
sudo bash scripts/setup-cloudwatch-agent.sh
```

### Step 3: PM2 메트릭 수집 Cron 설정

```bash
# Crontab 편집
crontab -e

# 다음 라인 추가 (매 1분마다 실행)
*/1 * * * * cd /home/ubuntu/asset-transform && /usr/bin/node scripts/cloudwatch-pm2-metrics.js >> /var/log/pm2-metrics.log 2>&1
```

**수동 테스트:**

```bash
cd /home/ubuntu/asset-transform
node scripts/cloudwatch-pm2-metrics.js

# 출력 예시:
# 🚀 Starting PM2 → CloudWatch metrics collection...
# 📍 Instance ID: i-0123456789abcdef
# 📊 Found 2 PM2 processes
# 📈 Created 14 metric data points
# ✅ Sent 14 metrics to CloudWatch (batch 1)
# ✅ Successfully sent all metrics to CloudWatch
```

### Step 4: CloudWatch Dashboard 생성

```bash
# AWS Console에서 수동 생성 또는 CLI 사용
aws cloudwatch put-dashboard \
  --dashboard-name "ImageProxy-Production" \
  --dashboard-body file://config/cloudwatch-dashboard.json
```

### Step 5: CloudWatch Alarms 설정

```bash
# SNS Topic 및 Alarms 생성
bash scripts/setup-cloudwatch-alarms.sh

# Email 알림 구독
aws sns subscribe \
  --topic-arn arn:aws:sns:ap-northeast-2:YOUR_ACCOUNT_ID:snapkit-asset-transform-alerts \
  --protocol email \
  --notification-endpoint your@email.com

# 이메일 확인 및 구독 승인
```

### Step 6: Slack 알림 설정 (선택사항)

1. **Slack Incoming Webhook 생성**
   - https://api.slack.com/messaging/webhooks
   - Webhook URL 복사

2. **Lambda 함수 생성**

   ```bash
   # Lambda 함수 코드 준비
   zip lambda-function.zip scripts/sns-to-slack-lambda.js

   # Lambda 함수 생성
   aws lambda create-function \
     --function-name snapkit-sns-to-slack \
     --runtime nodejs22.x \
     --role arn:aws:iam::YOUR_ACCOUNT_ID:role/lambda-execution-role \
     --handler sns-to-slack-lambda.handler \
     --zip-file fileb://lambda-function.zip \
     --environment Variables="{SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK/URL}"
   ```

3. **SNS Topic을 Lambda 트리거로 추가**
   ```bash
   aws sns subscribe \
     --topic-arn arn:aws:sns:ap-northeast-2:YOUR_ACCOUNT_ID:snapkit-asset-transform-alerts \
     --protocol lambda \
     --notification-endpoint arn:aws:lambda:ap-northeast-2:YOUR_ACCOUNT_ID:function:snapkit-sns-to-slack
   ```

---

## 모니터링 메트릭

### PM2 커스텀 메트릭 (Namespace: `Snapkit/ImageProxy`)

| 메트릭 이름          | 단위      | 설명                              | 권장 임계값   |
| -------------------- | --------- | --------------------------------- | ------------- |
| `ProcessCount`       | Count     | 총 PM2 프로세스 개수              | 정상: 2       |
| `OnlineProcessCount` | Count     | 온라인 상태 프로세스 개수         | 정상: 2       |
| `ProcessCPU`         | Percent   | 각 프로세스 CPU 사용률            | 주의: >80%    |
| `ProcessMemory`      | Megabytes | 각 프로세스 메모리 사용량         | 주의: >1500MB |
| `ProcessRestarts`    | Count     | 프로세스 재시작 누적 횟수         | 급증 감지     |
| `ProcessStatus`      | None      | 프로세스 상태 (1=online, 0=other) | 정상: 1       |
| `ProcessUptime`      | Seconds   | 프로세스 가동 시간                | -             |

### EC2 시스템 메트릭 (Namespace: `Snapkit/EC2`)

| 메트릭 이름       | 단위    | 설명          | 권장 임계값 |
| ----------------- | ------- | ------------- | ----------- |
| `CPU_IDLE`        | Percent | CPU 유휴 시간 | 경고: <20%  |
| `CPU_IOWAIT`      | Percent | I/O 대기 시간 | 주의: >20%  |
| `MEM_USED`        | Percent | 메모리 사용률 | 경고: >90%  |
| `DISK_USED`       | Percent | 디스크 사용률 | 경고: >80%  |
| `tcp_established` | Count   | 활성 TCP 연결 | -           |

### 로그 그룹

| 로그 그룹                                     | 보관 기간 | 설명                      |
| --------------------------------------------- | --------- | ------------------------- |
| `/snapkit/asset-transform/error`              | 7일       | PM2 에러 로그             |
| `/snapkit/asset-transform/app`                | 7일       | PM2 일반 로그             |
| `/snapkit/asset-transform/metrics-collection` | 3일       | 메트릭 수집 스크립트 로그 |

---

## 대시보드 사용법

### CloudWatch Console 접속

1. AWS Console → CloudWatch → Dashboards
2. "ImageProxy-Production" 선택

### 주요 위젯

#### 1. PM2 Process Count

- 총 프로세스 개수와 온라인 프로세스 비교
- **정상**: 두 선이 일치 (OnlineProcessCount = ProcessCount)
- **주의**: 차이 발생 시 일부 프로세스가 offline/errored 상태

#### 2. PM2 Process CPU Usage

- Average: 평균 CPU 사용률
- Maximum: 최대 CPU 사용률
- **정상**: 50% 이하
- **주의**: 80% 이상 지속

#### 3. PM2 Process Memory Usage

- 프로세스별 메모리 사용량
- **정상**: 1GB 이하
- **주의**: 1.5GB 이상 (메모리 누수 가능성)

#### 4. EC2 Memory Usage

- 시스템 전체 메모리 사용률
- **정상**: 70% 이하
- **경고**: 90% 이상

#### 5. Recent Errors

- CloudWatch Logs Insights로 최근 에러 20개 표시
- 클릭하여 상세 로그 확인 가능

### CloudWatch Logs Insights 쿼리

**에러 로그 분석:**

```
fields @timestamp, @message
| filter @message like /ERROR/
| sort @timestamp desc
| limit 100
```

**특정 시간대 에러 집계:**

```
fields @timestamp, @message
| filter @message like /ERROR/
| stats count() by bin(5m) as time_bucket
```

**느린 요청 분석:**

```
fields @timestamp, @message
| filter @message like /took \d{4,}/
| parse @message /took (?<duration>\d+)/
| stats avg(duration), max(duration) by bin(5m)
```

**프로세스별 에러 집계:**

```
fields @timestamp, @message
| filter @message like /ERROR/
| parse @message /\[Process (?<processId>\d+)\]/
| stats count() by processId
```

---

## 알림 설정

### 설정된 Alarms

| Alarm 이름                | 조건                   | 평가 기간 | 동작     |
| ------------------------- | ---------------------- | --------- | -------- |
| `ImageProxy-HighCPU`      | CPU_IDLE < 20%         | 5분       | SNS 알림 |
| `ImageProxy-HighMemory`   | MEM_USED > 90%         | 5분       | SNS 알림 |
| `ImageProxy-ProcessDown`  | OnlineProcessCount < 2 | 2분       | SNS 알림 |
| `ImageProxy-HighDisk`     | DISK_USED > 80%        | 3분       | SNS 알림 |
| `ImageProxy-HighRestarts` | ProcessRestarts > 10   | 1분       | SNS 알림 |

### Slack 알림 예시

```
🚨 ImageProxy-HighMemory
State: ALARM
Metric: MEM_USED
Namespace: Snapkit/EC2
Threshold: 90
Reason: Threshold Crossed: 1 datapoint [92.5] was greater than the threshold (90.0).
Time: 2025-01-06 15:30:00
```

### 알림 채널 추가

**Email 추가:**

```bash
aws sns subscribe \
  --topic-arn arn:aws:sns:ap-northeast-2:YOUR_ACCOUNT_ID:snapkit-asset-transform-alerts \
  --protocol email \
  --notification-endpoint additional@email.com
```

**SMS 추가:**

```bash
aws sns subscribe \
  --topic-arn arn:aws:sns:ap-northeast-2:YOUR_ACCOUNT_ID:snapkit-asset-transform-alerts \
  --protocol sms \
  --notification-endpoint +821012345678
```

---

## 문제 해결

### 메트릭이 CloudWatch에 표시되지 않음

**1. PM2 메트릭이 없는 경우:**

```bash
# Cron 작업 확인
crontab -l | grep cloudwatch

# 수동 실행 테스트
cd /home/ubuntu/asset-transform
node scripts/cloudwatch-pm2-metrics.js

# 로그 확인
tail -f /var/log/pm2-metrics.log
```

**2. 시스템 메트릭이 없는 경우:**

```bash
# CloudWatch Agent 상태 확인
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -m ec2 \
  -a query

# Agent 재시작
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -m ec2 \
  -a stop

sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config \
  -m ec2 \
  -s \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json

# 로그 확인
sudo tail -f /opt/aws/amazon-cloudwatch-agent/logs/amazon-cloudwatch-agent.log
```

**3. IAM 권한 확인:**

```bash
# EC2에서 CloudWatch PutMetricData 권한 테스트
aws cloudwatch put-metric-data \
  --namespace Test \
  --metric-name TestMetric \
  --value 1

# 에러 없이 성공하면 권한 OK
```

### 알림이 전송되지 않음

**1. SNS 구독 상태 확인:**

```bash
aws sns list-subscriptions-by-topic \
  --topic-arn arn:aws:sns:ap-northeast-2:YOUR_ACCOUNT_ID:snapkit-asset-transform-alerts

# Status가 "Confirmed"인지 확인
```

**2. Email 구독 확인 메일 재전송:**

```bash
# 구독 삭제 후 재생성
aws sns subscribe \
  --topic-arn arn:aws:sns:ap-northeast-2:YOUR_ACCOUNT_ID:snapkit-asset-transform-alerts \
  --protocol email \
  --notification-endpoint your@email.com
```

**3. Slack Lambda 테스트:**

```bash
# Lambda 로그 확인
aws logs tail /aws/lambda/snapkit-sns-to-slack --follow

# 테스트 이벤트 전송
aws sns publish \
  --topic-arn arn:aws:sns:ap-northeast-2:YOUR_ACCOUNT_ID:snapkit-asset-transform-alerts \
  --message "Test alert"
```

### 로그가 표시되지 않음

**1. 로그 파일 경로 확인:**

```bash
# 로그 파일이 존재하는지 확인
ls -la /home/ubuntu/asset-transform/logs/

# CloudWatch Agent 설정의 경로와 일치하는지 확인
cat /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json | grep file_path
```

**2. 로그 그룹 및 스트림 확인:**

```bash
# 로그 그룹 목록
aws logs describe-log-groups --log-group-name-prefix "/snapkit/asset-transform"

# 로그 스트림 목록
aws logs describe-log-streams \
  --log-group-name "/snapkit/asset-transform/error" \
  --order-by LastEventTime \
  --descending
```

---

## 비용 관리

### 예상 월간 비용 (3 EC2 인스턴스 기준)

| 항목                     | 수량          | 단가               | 월간 비용    |
| ------------------------ | ------------- | ------------------ | ------------ |
| **CloudWatch Metrics**   |               |                    |              |
| - 기본 EC2 메트릭        | 무료          | $0                 | $0           |
| - 커스텀 메트릭 (PM2)    | ~10개         | $0.30/메트릭       | $3.00        |
| **CloudWatch Logs**      |               |                    |              |
| - 수집 (5GB/월 예상)     | 5GB           | 무료 티어          | $0           |
| - 저장 (7일 보관)        | ~1GB          | $0.03/GB           | $0.03        |
| **CloudWatch Alarms**    | 5개           | 무료 (10개까지)    | $0           |
| **CloudWatch Dashboard** | 1개           | 무료 (3개까지)     | $0           |
| **SNS**                  | 1,000 알림/월 | 무료 (1,000개까지) | $0           |
| **Lambda (Slack 연동)**  | 500 실행/월   | 무료 티어          | $0           |
| **총 예상 비용**         |               |                    | **~$3-5/월** |

### 비용 최적화 팁

1. **로그 보관 기간 최소화**

   ```bash
   # 로그 보관 기간을 7일로 제한 (이미 설정됨)
   aws logs put-retention-policy \
     --log-group-name "/snapkit/asset-transform/error" \
     --retention-in-days 7
   ```

2. **불필요한 메트릭 제거**
   - `scripts/cloudwatch-pm2-metrics.js`에서 사용하지 않는 메트릭 주석 처리

3. **메트릭 수집 주기 조정**

   ```bash
   # Cron을 1분 → 5분으로 변경하여 비용 80% 절감
   */5 * * * * cd /home/ubuntu/asset-transform && /usr/bin/node scripts/cloudwatch-pm2-metrics.js
   ```

4. **비용 알림 설정**
   ```bash
   # CloudWatch 비용 알림 설정
   # AWS Console → Billing → Budget Alerts
   ```

---

## 유지보수

### 정기 점검 체크리스트 (월 1회)

- [ ] CloudWatch Dashboard에서 이상 패턴 확인
- [ ] Alarm 히스토리 리뷰
- [ ] 로그 저장 용량 확인
- [ ] 비용 사용량 검토
- [ ] 불필요한 메트릭 정리
- [ ] Lambda 함수 에러 로그 확인

### 업데이트

**PM2 메트릭 스크립트 업데이트:**

```bash
cd /home/ubuntu/asset-transform
git pull origin main
node scripts/cloudwatch-pm2-metrics.js  # 테스트
```

**CloudWatch Agent 업데이트:**

```bash
wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i amazon-cloudwatch-agent.deb
sudo systemctl restart amazon-cloudwatch-agent
```

---

## 참고 자료

- [AWS CloudWatch 공식 문서](https://docs.aws.amazon.com/cloudwatch/)
- [CloudWatch Agent 설정 가이드](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/Install-CloudWatch-Agent.html)
- [CloudWatch Logs Insights 쿼리 문법](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html)
- [PM2 공식 문서](https://pm2.keymetrics.io/docs/)

---

## 문의

- 기술 문의: #dev-asset-transform Slack 채널
- 긴급 장애: On-call Engineer (+82-10-XXXX-XXXX)

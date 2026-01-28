#!/usr/bin/env node

/**
 * PM2 메트릭을 CloudWatch로 전송하는 스크립트
 *
 * 사용법:
 * 1. 수동 실행: node scripts/cloudwatch-pm2-metrics.js
 * 2. Cron 설정: */1 * * * * cd /path/to/asset-transform && node scripts/cloudwatch-pm2-metrics.js
 *
 * 전송 메트릭:
 * - PM2/ProcessCount: 총 프로세스 개수
 * - PM2/ProcessCPU: 각 프로세스 CPU 사용률
 * - PM2/ProcessMemory: 각 프로세스 메모리 사용량 (MB)
 * - PM2/ProcessRestarts: 재시작 횟수
 * - PM2/ProcessStatus: 프로세스 상태 (1=online, 0=stopped/errored)
 */

const pm2 = require('pm2');
const { CloudWatchClient, PutMetricDataCommand } = require('@aws-sdk/client-cloudwatch');
const os = require('os');

// CloudWatch 클라이언트 초기화
const cloudwatch = new CloudWatchClient({
  region: process.env.AWS_REGION || 'ap-northeast-2',
});

// 인스턴스 ID 가져오기 (EC2 메타데이터 또는 hostname)
let instanceId = os.hostname();

// EC2 인스턴스 ID 가져오기 시도
async function getInstanceId() {
  try {
    const http = require('http');
    return new Promise((resolve) => {
      const req = http.get(
        'http://169.254.169.254/latest/meta-data/instance-id',
        { timeout: 1000 },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => resolve(data || os.hostname()));
        }
      );
      req.on('error', () => resolve(os.hostname()));
      req.on('timeout', () => {
        req.destroy();
        resolve(os.hostname());
      });
    });
  } catch (error) {
    return os.hostname();
  }
}

/**
 * PM2 프로세스 목록 가져오기
 */
function getPM2Processes() {
  return new Promise((resolve, reject) => {
    pm2.connect((err) => {
      if (err) {
        reject(err);
        return;
      }

      pm2.list((err, processes) => {
        pm2.disconnect();

        if (err) {
          reject(err);
          return;
        }

        resolve(processes);
      });
    });
  });
}

/**
 * CloudWatch 메트릭 데이터 생성
 */
function createMetricData(processes, instanceId) {
  const metrics = [];
  const namespace = 'Snapkit/ImageProxy';
  const timestamp = new Date();

  // 공통 Dimensions
  const commonDimensions = [
    { Name: 'InstanceId', Value: instanceId },
    { Name: 'Environment', Value: process.env.NODE_ENV || 'production' },
  ];

  // 1. 총 프로세스 개수
  metrics.push({
    MetricName: 'ProcessCount',
    Value: processes.length,
    Unit: 'Count',
    Timestamp: timestamp,
    Dimensions: commonDimensions,
  });

  // 2. 온라인 프로세스 개수
  const onlineCount = processes.filter((p) => p.pm2_env.status === 'online').length;
  metrics.push({
    MetricName: 'OnlineProcessCount',
    Value: onlineCount,
    Unit: 'Count',
    Timestamp: timestamp,
    Dimensions: commonDimensions,
  });

  // 3. 각 프로세스별 메트릭
  processes.forEach((process) => {
    const processName = process.name;
    const processDimensions = [
      ...commonDimensions,
      { Name: 'ProcessName', Value: processName },
      { Name: 'ProcessId', Value: String(process.pm_id) },
    ];

    // CPU 사용률
    metrics.push({
      MetricName: 'ProcessCPU',
      Value: process.monit.cpu || 0,
      Unit: 'Percent',
      Timestamp: timestamp,
      Dimensions: processDimensions,
    });

    // 메모리 사용량 (MB)
    const memoryMB = (process.monit.memory || 0) / (1024 * 1024);
    metrics.push({
      MetricName: 'ProcessMemory',
      Value: memoryMB,
      Unit: 'Megabytes',
      Timestamp: timestamp,
      Dimensions: processDimensions,
    });

    // 재시작 횟수
    metrics.push({
      MetricName: 'ProcessRestarts',
      Value: process.pm2_env.restart_time || 0,
      Unit: 'Count',
      Timestamp: timestamp,
      Dimensions: processDimensions,
    });

    // 프로세스 상태 (1=online, 0=other)
    const statusValue = process.pm2_env.status === 'online' ? 1 : 0;
    metrics.push({
      MetricName: 'ProcessStatus',
      Value: statusValue,
      Unit: 'None',
      Timestamp: timestamp,
      Dimensions: processDimensions,
    });

    // Uptime (초)
    const uptimeSeconds = Date.now() - (process.pm2_env.pm_uptime || 0);
    metrics.push({
      MetricName: 'ProcessUptime',
      Value: Math.floor(uptimeSeconds / 1000),
      Unit: 'Seconds',
      Timestamp: timestamp,
      Dimensions: processDimensions,
    });
  });

  return metrics;
}

/**
 * CloudWatch에 메트릭 전송 (20개씩 배치)
 */
async function sendMetricsToCloudWatch(metrics) {
  const namespace = 'Snapkit/ImageProxy';
  const batchSize = 20; // CloudWatch API 제한

  for (let i = 0; i < metrics.length; i += batchSize) {
    const batch = metrics.slice(i, i + batchSize);

    const command = new PutMetricDataCommand({
      Namespace: namespace,
      MetricData: batch,
    });

    try {
      await cloudwatch.send(command);
      console.log(`✅ Sent ${batch.length} metrics to CloudWatch (batch ${Math.floor(i / batchSize) + 1})`);
    } catch (error) {
      console.error(`❌ Failed to send metrics batch ${Math.floor(i / batchSize) + 1}:`, error.message);
      throw error;
    }
  }
}

/**
 * 메인 실행 함수
 */
async function main() {
  try {
    console.log('🚀 Starting PM2 → CloudWatch metrics collection...');

    // 인스턴스 ID 가져오기
    instanceId = await getInstanceId();
    console.log(`📍 Instance ID: ${instanceId}`);

    // PM2 프로세스 목록 가져오기
    const processes = await getPM2Processes();
    console.log(`📊 Found ${processes.length} PM2 processes`);

    if (processes.length === 0) {
      console.log('⚠️  No PM2 processes found. Skipping metric push.');
      process.exit(0);
    }

    // 메트릭 데이터 생성
    const metrics = createMetricData(processes, instanceId);
    console.log(`📈 Created ${metrics.length} metric data points`);

    // CloudWatch에 전송
    await sendMetricsToCloudWatch(metrics);

    console.log('✅ Successfully sent all metrics to CloudWatch');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error collecting/sending PM2 metrics:', error);
    process.exit(1);
  }
}

// 스크립트 실행
if (require.main === module) {
  main();
}

module.exports = { getPM2Processes, createMetricData, sendMetricsToCloudWatch };

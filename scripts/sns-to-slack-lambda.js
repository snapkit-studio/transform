/**
 * SNS → Slack Lambda 함수
 *
 * CloudWatch Alarm → SNS → Lambda → Slack Webhook
 *
 * 배포 방법:
 * 1. AWS Lambda 함수 생성
 * 2. 이 코드를 Lambda 함수에 업로드
 * 3. 환경 변수 설정: SLACK_WEBHOOK_URL
 * 4. SNS Topic을 Lambda 트리거로 추가
 *
 * 환경 변수:
 * - SLACK_WEBHOOK_URL: Slack Incoming Webhook URL
 * - SLACK_CHANNEL (선택): 기본 채널 오버라이드
 */

const https = require('https');
const url = require('url');

// Slack Webhook URL (환경 변수에서 읽기)
const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;
const SLACK_CHANNEL = process.env.SLACK_CHANNEL || '#alerts-asset-transform';

/**
 * CloudWatch Alarm 메시지 파싱
 */
function parseAlarmMessage(snsMessage) {
  try {
    const message = JSON.parse(snsMessage.Message);
    return {
      alarmName: message.AlarmName || 'Unknown',
      newState: message.NewStateValue || 'Unknown',
      reason: message.NewStateReason || 'No reason provided',
      timestamp: message.StateChangeTime || new Date().toISOString(),
      metricName: message.Trigger?.MetricName || 'Unknown',
      threshold: message.Trigger?.Threshold || 'N/A',
      namespace: message.Trigger?.Namespace || 'Unknown',
    };
  } catch (error) {
    console.error('Error parsing alarm message:', error);
    return {
      alarmName: 'Parse Error',
      newState: 'UNKNOWN',
      reason: snsMessage.Message,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Slack 메시지 포맷팅
 */
function formatSlackMessage(alarm) {
  // 상태별 색상 및 이모지
  let color = '#808080';
  let emoji = ':grey_question:';

  if (alarm.newState === 'ALARM') {
    color = '#FF0000'; // 빨강
    emoji = ':rotating_light:';
  } else if (alarm.newState === 'OK') {
    color = '#00FF00'; // 초록
    emoji = ':white_check_mark:';
  } else if (alarm.newState === 'INSUFFICIENT_DATA') {
    color = '#FFA500'; // 주황
    emoji = ':warning:';
  }

  return {
    channel: SLACK_CHANNEL,
    username: 'CloudWatch Alarm',
    icon_emoji: ':aws:',
    attachments: [
      {
        color: color,
        title: `${emoji} ${alarm.alarmName}`,
        fields: [
          {
            title: 'State',
            value: alarm.newState,
            short: true,
          },
          {
            title: 'Metric',
            value: alarm.metricName,
            short: true,
          },
          {
            title: 'Namespace',
            value: alarm.namespace,
            short: true,
          },
          {
            title: 'Threshold',
            value: String(alarm.threshold),
            short: true,
          },
          {
            title: 'Reason',
            value: alarm.reason,
            short: false,
          },
          {
            title: 'Time',
            value: new Date(alarm.timestamp).toLocaleString('ko-KR', {
              timeZone: 'Asia/Seoul',
            }),
            short: false,
          },
        ],
        footer: 'Snapkit Image Proxy',
        ts: Math.floor(new Date(alarm.timestamp).getTime() / 1000),
      },
    ],
  };
}

/**
 * Slack Webhook으로 메시지 전송
 */
function postToSlack(message) {
  return new Promise((resolve, reject) => {
    const webhookUrl = url.parse(SLACK_WEBHOOK_URL);
    const payload = JSON.stringify(message);

    const options = {
      hostname: webhookUrl.hostname,
      port: 443,
      path: webhookUrl.path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve({ statusCode: 200, body: 'Message sent to Slack' });
        } else {
          reject(new Error(`Slack returned status ${res.statusCode}: ${body}`));
        }
      });
    });

    req.on('error', (error) => reject(error));
    req.write(payload);
    req.end();
  });
}

/**
 * Lambda Handler
 */
exports.handler = async (event) => {
  console.log('Received event:', JSON.stringify(event, null, 2));

  // Slack Webhook URL 확인
  if (!SLACK_WEBHOOK_URL) {
    const errorMsg = 'SLACK_WEBHOOK_URL environment variable not set';
    console.error(errorMsg);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: errorMsg }),
    };
  }

  try {
    // SNS 메시지 처리
    const snsMessage = event.Records[0].Sns;
    console.log('SNS Message:', snsMessage);

    // Alarm 메시지 파싱
    const alarm = parseAlarmMessage(snsMessage);
    console.log('Parsed alarm:', alarm);

    // Slack 메시지 포맷팅
    const slackMessage = formatSlackMessage(alarm);
    console.log('Slack message:', JSON.stringify(slackMessage, null, 2));

    // Slack으로 전송
    const result = await postToSlack(slackMessage);
    console.log('Success:', result);

    return {
      statusCode: 200,
      body: JSON.stringify({ message: 'Alert sent to Slack successfully' }),
    };
  } catch (error) {
    console.error('Error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message }),
    };
  }
};

// 로컬 테스트용
if (require.main === module) {
  const testEvent = {
    Records: [
      {
        Sns: {
          Message: JSON.stringify({
            AlarmName: 'Test-HighCPU',
            NewStateValue: 'ALARM',
            NewStateReason: 'Threshold Crossed: 1 datapoint [95.0] was greater than the threshold (80.0).',
            StateChangeTime: new Date().toISOString(),
            Trigger: {
              MetricName: 'CPUUtilization',
              Namespace: 'AWS/EC2',
              Threshold: 80,
            },
          }),
        },
      },
    ],
  };

  exports.handler(testEvent).then(console.log).catch(console.error);
}

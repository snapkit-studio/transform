module.exports = {
  apps: [
    {
      name: 'snapkit-asset-transform',
      script: './dist/src/main.js',
      instances: 2, // t3a.medium 2 vCPU 모두 활용하기 위해 2개 인스턴스
      exec_mode: 'cluster',
      max_memory_restart: '1200M', // 각 프로세스당 1200MB, 총 2.4GB 사용 (t3a.medium 4GB RAM 기준)
      node_args: '--max-old-space-size=1536', // V8 힙 메모리 1536MB로 제한 (메모리 여유 확보)
      env: {
        NODE_ENV: 'production',
        ENVIRONMENT: 'production',
      },
      // 로그 관리
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      error_file: './logs/err.log',
      out_file: './logs/out.log',
      log_file: './logs/combined.log',
      // 성능 모니터링
      pmx: true,
      // 클러스터 간 부하 분산
      instance_var: 'INSTANCE_ID',
      // 프로세스 재시작 정책
      min_uptime: '10s', // 10초 이상 실행되어야 정상으로 간주
      max_restarts: 10, // 재시작 횟수 제한
      // Fastify 서버 graceful shutdown
      kill_timeout: 5000,
      shutdown_with_message: true,
      // PM2 클러스터 실행으로 메모리와 CPU 효율 극대화
      wait_ready: true,
      listen_timeout: 5000,
    },
  ],
};

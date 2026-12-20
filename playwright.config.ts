import { defineConfig, devices } from '@playwright/test'

// 화면 확인 기준 너비: 스마트폰 390px, 태블릿 768px, 데스크톱 1440px (구현 계획 6장)
export default defineConfig({
  testDir: './tests/e2e',
  // 개발 서버(5173, 여행 수첩과 같은 포트)와 겹치지 않도록 테스트는 5181 포트에서 따로 띄웁니다
  use: { baseURL: 'http://localhost:5181', locale: 'ko-KR' },
  webServer: {
    command: 'npm run dev -- --port 5181 --strictPort',
    url: 'http://localhost:5181',
    reuseExistingServer: true,
  },
  projects: [
    {
      name: 'mobile',
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
})

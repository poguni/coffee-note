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
    // 테스트는 모든 요청을 가로채므로 실제 키가 필요 없습니다 (.env.local이 없어도 돌아가게)
    env: {
      VITE_SUPABASE_URL: 'https://exsxsbqrjuwnvdssohae.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'e2e-anon-key',
      VITE_KAKAO_JS_KEY: 'e2e-fake-key',
      // .env.local의 실제 구글 키·지도 ID 대신 가짜 값을 씁니다 (구글 지도 요청도 가로챔)
      VITE_GOOGLE_MAPS_KEY: 'e2e-fake-key',
      VITE_GOOGLE_MAP_ID_ROASTERY: 'e2e-map-roastery',
      VITE_GOOGLE_MAP_ID_LAB: 'e2e-map-lab',
      VITE_GOOGLE_MAP_ID_KISSATEN: 'e2e-map-kissaten',
    },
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

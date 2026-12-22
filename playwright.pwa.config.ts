import { defineConfig, devices } from '@playwright/test'
import { FAKE_BUILD_ENV } from './tests/buildEnv'

// PWA (구현 계획 5-1): 서비스 워커는 빌드 결과에만 있으므로 배포와 같은 빌드(vite preview)에서 확인합니다.
// 실행: npm run e2e:pwa (화면 테스트와 따로 돌립니다)
export default defineConfig({
  testDir: './tests/pwa',
  timeout: 60_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:4175',
    locale: 'ko-KR',
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    // 개발용 dist를 덮어쓰지 않도록 따로 빌드합니다
    command:
      'npx tsc -b && npx vite build --outDir dist-pwa && npx vite preview --outDir dist-pwa --port 4175 --strictPort',
    url: 'http://localhost:4175',
    reuseExistingServer: false,
    timeout: 180_000,
    // 화면 테스트와 같은 가짜 값으로 빌드합니다 (모든 요청을 가로챔)
    env: FAKE_BUILD_ENV,
  },
})

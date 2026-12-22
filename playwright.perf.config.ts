import { defineConfig } from '@playwright/test'
import { FAKE_BUILD_ENV } from './tests/buildEnv'

// 성능 측정 (구현 계획 5-5, 여행 수첩에서 옮김): 배포와 같은 빌드(vite preview)에서 Lighthouse 모바일 점수를 잽니다.
// 실행: npm run perf (화면 테스트와 따로 돌립니다)
// 배포 주소를 잴 때: PERF_URL=https://<배포 주소> npm run perf (로그인한 화면은 똑같이 가짜 데이터로 그립니다)
const target = process.env.PERF_URL?.replace(/\/$/, '')

export default defineConfig({
  testDir: './tests/perf',
  timeout: 15 * 60_000,
  use: { baseURL: target ?? 'http://localhost:4176' },
  webServer: target
    ? undefined
    : {
        // 개발용 dist를 덮어쓰지 않도록 따로 빌드합니다
        command:
          'npx tsc -b && npx vite build --outDir dist-perf && npx vite preview --outDir dist-perf --port 4176 --strictPort',
        url: 'http://localhost:4176',
        reuseExistingServer: false,
        timeout: 180_000,
        env: FAKE_BUILD_ENV,
      },
})

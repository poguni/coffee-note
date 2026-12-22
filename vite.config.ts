/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import pkg from './package.json' with { type: 'json' }

/**
 * PWA (구현 계획 5-1, 여행 수첩에서 옮김): 빌드 결과 파일 목록을 src/pwa/sw.js에 채워 dist/sw.js로 내보냅니다.
 * 파일 목록이 바뀌면 버전도 바뀌어, 다시 배포했을 때 브라우저가 새 서비스 워커를 설치합니다.
 */
function pwaServiceWorker(): Plugin {
  return {
    name: 'cn-pwa-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map'))
      // public 폴더 중 오프라인에 필요한 것: 아이콘, 테마 대표 그림(webp), 앱 정보
      const icons = readdirSync('public/icons').map((f) => `icons/${f}`)
      const images = readdirSync('public/images')
        .filter((f) => f.endsWith('.webp'))
        .map((f) => `images/${f}`)
      const publicFiles = [...icons, ...images, 'favicon.svg', 'manifest.webmanifest']
      const files = [...built, ...publicFiles]
      // 버전: 파일 이름과 내용 모두 (index.html·아이콘·매니페스트만 바뀌어도 새 서비스 워커가 설치되게)
      const hash = createHash('sha256').update(files.join('\n'))
      for (const item of Object.values(bundle))
        hash.update(item.type === 'chunk' ? item.code : item.source)
      for (const f of publicFiles) hash.update(readFileSync(`public/${f}`))
      const source = readFileSync('src/pwa/sw.js', 'utf8')
        .replace('__CN_VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__CN_PRECACHE__', JSON.stringify(files.map((f) => `/${f}`)))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pwaServiceWorker()],
  // 설정 > 앱 정보에 보이는 버전
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    rolldownOptions: {
      output: {
        // 처음부터 쓰는 라이브러리만 따로 묶어, 앱 코드가 바뀌어도 브라우저에 남은 것을 다시 씁니다
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
})

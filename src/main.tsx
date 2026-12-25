import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { QueryProvider } from './app/QueryProvider'
import { router } from './app/router'
import { AuthProvider } from './features/auth/AuthProvider'
import { clearAiKeys } from './features/recommend/openrouter'
import { SettingsSync } from './features/settings/SettingsSync'
import { applyTheme } from './theme/applyTheme'
import { ThemeProvider } from './theme/ThemeProvider'
import { readStoredTheme } from './theme/themes'
import './styles/tokens.base.css'

// 첫 렌더링 전에 테마와 그 글꼴을 적용합니다 (index.html의 스크립트가 data-theme은 이미 맞춰 둠)
applyTheme(readStoredTheme())

// 예전에는 AI 키를 브라우저를 닫아도 남게 저장했습니다. 남아 있으면 지웁니다
clearAiKeys('local')

// 홈 화면 설치와 인터넷 없이 열기 (PWA, 구현 계획 5-1). 개발 서버에서는 쓰지 않습니다 (sw.js는 빌드 때 만들어짐).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .catch((e) => console.warn('서비스 워커 등록 실패', e))
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <ThemeProvider>
        <QueryProvider>
          <SettingsSync />
          <RouterProvider router={router} />
        </QueryProvider>
      </ThemeProvider>
    </AuthProvider>
  </StrictMode>,
)

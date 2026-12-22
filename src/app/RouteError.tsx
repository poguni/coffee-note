import { useRouteError } from 'react-router'
import ui from '../components/ui.module.css'
import { CHUNK_RELOADED, isStaleChunkError } from './staleChunk'

/**
 * 화면을 그리다 난 오류 (구현 계획 5-6).
 * 새로 배포한 뒤 열려 있던 탭이 예전 화면 파일을 찾으면 한 번만 새로 고쳐 새 버전을 받습니다
 * (계속 실패하면 되풀이하지 않고 안내를 보여 줌).
 */
export function RouteError() {
  const error = useRouteError()
  if (isStaleChunkError(error) && !sessionStorage.getItem(CHUNK_RELOADED)) {
    sessionStorage.setItem(CHUNK_RELOADED, '1')
    window.location.reload()
    return null
  }
  sessionStorage.removeItem(CHUNK_RELOADED)
  console.error(error)
  return (
    <main className={ui.panel} style={{ margin: 24 }} aria-labelledby="route-error-title">
      <h1 id="route-error-title">화면을 열지 못했어요</h1>
      <p>앱이 새 버전으로 바뀌었거나 인터넷 연결이 끊겼을 수 있어요. 새로 고쳐 주세요.</p>
      <button type="button" className={ui.btnPrimary} onClick={() => window.location.reload()}>
        새로 고침
      </button>
    </main>
  )
}

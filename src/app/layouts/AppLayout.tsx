import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { SavedToast } from '../../components/SavedToast/SavedToast'
import { CHUNK_RELOADED } from '../staleChunk'
import { useAuth } from '../../features/auth/AuthContext'
import { useRefreshGoogleCoords } from '../../features/map/api'
import { recordKeys } from '../../features/record/api'
import styles from './AppLayout.module.css'
import { MobileHeader } from './MobileHeader'
import { Sidebar } from './Sidebar'
import { TabBar } from './TabBar'

/**
 * 로그인 후 화면의 틀 (DESIGN.md 5.1)
 * - 데스크톱(1024px~): 왼쪽 메뉴 220px + 넓은 본문 (최대 폭 제한 없음)
 * - 태블릿(768~1023px): 메뉴가 위로 올라가 가로로 놓임
 * - 모바일(~767px): 머리글 + 하단 메뉴 5칸
 */
export function AppLayout() {
  const qc = useQueryClient()
  const { user } = useAuth()
  // 구글 매장 좌표는 30일 안에 다시 받아야 하므로(구현 계획 M3-0), 앱을 열 때 오래된 좌표를 확인합니다
  useRefreshGoogleCoords(user?.id, () => void qc.invalidateQueries({ queryKey: recordKeys.all }))
  // 화면 파일을 불러와 틀이 그려졌으면(실패하면 RouteError가 대신 그려짐), 다음 배포 때도
  // 한 번 자동으로 새로 고칠 수 있게 표시를 지웁니다
  useEffect(() => sessionStorage.removeItem(CHUNK_RELOADED), [])
  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#main">
        본문으로 건너뛰기
      </a>
      <div className={styles.side}>
        <Sidebar />
      </div>
      <div className={styles.mobileOnly}>
        <MobileHeader />
      </div>
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <div className={styles.mobileOnly}>
        <TabBar />
      </div>
      <SavedToast />
    </div>
  )
}

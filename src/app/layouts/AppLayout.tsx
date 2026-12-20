import { Outlet } from 'react-router'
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
    </div>
  )
}

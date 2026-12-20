import { Link } from 'react-router'
import ui from '../components/ui.module.css'

/**
 * 메뉴에는 있지만 아직 만들지 않은 화면 (개발 중에만 보임).
 * 어느 단계에서 만드는지 알려 주고, 각 단계에서 실제 화면으로 바뀝니다 (구현 계획 6장).
 */
export function PlannedPage({ title, milestone }: { title: string; milestone: string }) {
  return (
    <section className={ui.panel} aria-labelledby="planned-title">
      <h1 id="planned-title">{title}</h1>
      <p>이 화면은 구현 계획 {milestone} 단계에서 만들어요.</p>
      <Link to="/" className={ui.btnSecondary}>
        홈으로
      </Link>
    </section>
  )
}

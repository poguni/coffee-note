import { Link } from 'react-router'
import ui from '../components/ui.module.css'

export function NotFoundPage() {
  return (
    <section className={ui.panel} aria-labelledby="nf-title">
      <h1 id="nf-title">찾는 화면이 없어요</h1>
      <p>주소가 바뀌었거나 지워진 기록일 수 있어요.</p>
      <Link to="/" className={ui.btnSecondary}>
        홈으로
      </Link>
    </section>
  )
}

import { Link, Outlet } from 'react-router'
import { RecordCard } from '../../components/RecordCard/RecordCard'
import { HeroIllustration } from '../../components/Illustration/HeroIllustration'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { useRecentRecords } from '../record/api'
import styles from './HomePage.module.css'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** 인사 영역 (시안 A·B·C 데스크톱 홈 상단). 문구는 테마마다 다르고 구조는 같습니다. */
function Hero() {
  const { theme } = useTheme()
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const d = now.getDate()
  const pad = (n: number) => String(n).padStart(2, '0')

  if (theme === 'kissaten') {
    return (
      <section className={`${styles.hero} ${styles.passport}`}>
        <div className={styles.cover}>
          <span className={styles.coverJa} lang="ja">
            珈琲旅券
          </span>
          <HeroIllustration />
          <span className={styles.coverTitle}>COFFEE NOTE</span>
        </div>
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>
            {y}. {m}. {d} · 오늘 밤의 한 잔
          </p>
          <h1 className={styles.title}>
            서울에서 교토까지,
            <br />한 잔마다 스탬프 하나
          </h1>
          <div className={styles.actions}>
            <Link to="/new" className={ui.btnPrimary}>
              + 스탬프 찍기 (빠른 기록)
            </Link>
          </div>
          <p className={styles.mrz} aria-hidden="true">
            P&lt;KOR&lt;JPN&lt;&lt;COFFEE&lt;NOTE&lt;&lt;&lt;STAMPS&lt;&lt;&lt;&lt;
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className={styles.hero}>
      <div className={styles.heroText}>
        {theme === 'lab' ? (
          <p className={styles.eyebrow}>
            EXP. LOG · {y}-{pad(m)}-{pad(d)}
          </p>
        ) : (
          <p className={styles.eyebrow}>
            {m}월 {d}일 {WEEKDAYS[now.getDay()]}요일
          </p>
        )}
        <h1 className={styles.title}>
          오늘의 한 잔을
          <br />
          {theme === 'lab' ? '실험처럼 기록해요' : '원두 라벨처럼 남겨요'}
        </h1>
        {theme === 'lab' && (
          <p className={styles.lead}>맛은 측정하고, 취향은 데이터로 발견하는 커피 연구 노트</p>
        )}
        <div className={styles.actions}>
          <Link to="/new" className={ui.btnPrimary}>
            <Icon name="plus" size={18} strokeWidth={2.2} />
            빠른 기록 (30초)
          </Link>
        </div>
      </div>
      <div className={styles.art}>
        <HeroIllustration />
      </div>
    </section>
  )
}

const RECENT_TITLE: Record<Theme, string> = {
  roastery: '최근 기록',
  lab: '최근 샘플',
  kissaten: '최근 승차권',
}

/** 최근 기록 카드 목록 (구현 계획 1-7) */
function RecentRecords() {
  const { theme } = useTheme()
  const { data, isPending, isError } = useRecentRecords()
  if (isPending) return <p role="status">기록을 불러오는 중…</p>
  if (isError)
    return (
      <p className={ui.alert} role="alert">
        기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  if (data.length === 0) return <EmptyState />
  return (
    <section className={styles.recent} aria-labelledby="recent-title">
      <h2 id="recent-title" className={styles.recentTitle}>
        {RECENT_TITLE[theme]}
      </h2>
      <ul className={styles.cards}>
        {data.map((r) => (
          <li key={r.id}>
            <RecordCard record={r} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** 홈: 인사 영역과 최근 기록. 요약 4칸·지도는 M3·M4에서 더합니다. 빠른 기록(/new)은 이 화면 위에 열립니다 */
export function HomePage() {
  return (
    <>
      <Hero />
      <RecentRecords />
      <Outlet />
    </>
  )
}

function EmptyState() {
  return (
    <>
      <section className={`${ui.panel} ${styles.empty}`} aria-labelledby="empty-title">
        <h2 id="empty-title" className={styles.emptyTitle}>
          아직 기록한 커피가 없어요
        </h2>
        <p className={styles.emptyText}>
          카페에서 마신 첫 한 잔을 남겨 보세요. 매장과 음료 이름, 점수만 있으면 30초면 끝나요.
        </p>
        <Link to="/new" className={ui.btnSecondary}>
          첫 한 잔 기록하기
        </Link>
      </section>
    </>
  )
}

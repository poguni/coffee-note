import { Link } from 'react-router'
import ui from '../../components/ui.module.css'
import { shortDate } from '../../lib/dates'
import { useAllRecords } from '../record/api'
import { type BadgeGroup, badgeGroups, badgeTotals } from './badges'
import styles from './TastePage.module.css'

/** 수집 배지 (/taste/badges, PRD A-07): 모은 잔·매장·도시·산지·가공 방식·향미 */
export function BadgesPage() {
  const records = useAllRecords()
  if (records.isPending) return <p role="status">기록을 불러오는 중…</p>
  if (records.isError)
    return (
      <p className={ui.alert} role="alert">
        기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  const groups = badgeGroups(records.data)
  const { earned, all } = badgeTotals(groups)

  return (
    <div className={styles.page}>
      <Link to="/taste" className={styles.back}>
        ← 내 취향
      </Link>
      <header>
        <p className={styles.kicker}>COFFEE BADGES</p>
        <h1 className={styles.title}>수집 배지</h1>
      </header>
      <p className={styles.sentence}>
        배지 {all}개 가운데 {earned}개를 모았어요.
      </p>
      <p className={styles.empty}>
        기록에서 바로 세기 때문에 기록을 고치거나 지우면 배지도 바뀌어요.
      </p>
      {records.data.length === 0 && (
        <p>
          아직 기록이 없어요. <Link to="/new">첫 한 잔을 기록</Link>하면 배지가 쌓이기 시작해요.
        </p>
      )}
      <div className={styles.badgeGroups}>
        {groups.map((g) => (
          <BadgeSection key={g.id} group={g} />
        ))}
      </div>
    </div>
  )
}

function BadgeSection({ group }: { group: BadgeGroup }) {
  const { id, label, unit, hint, count, badges } = group
  const next = badges.find((b) => !b.earnedAt)
  return (
    <section className={`${ui.panel} ${styles.rank}`} aria-labelledby={`badge-${id}`}>
      <h2 id={`badge-${id}`} className={styles.rankTitle}>
        {label}
      </h2>
      <p className={styles.badgeNow}>
        지금 {count}
        {unit} · {next ? `다음 배지까지 ${next.goal - count}${unit}` : '배지를 모두 모았어요'}
      </p>
      <ul className={styles.badges}>
        {badges.map(({ goal, earnedAt }) => (
          <li key={goal} className={styles.badge} data-earned={earnedAt !== null}>
            <span className={styles.badgeMark}>
              {goal}
              <span className={styles.badgeUnit}>{unit}</span>
            </span>
            <span className={styles.count}>{earnedAt ? shortDate(earnedAt) : '아직'}</span>
          </li>
        ))}
      </ul>
      <p className={styles.empty}>{hint}</p>
    </section>
  )
}

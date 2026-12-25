import { Link } from 'react-router'
import ui from '../../components/ui.module.css'
import { useAllRecords } from '../record/api'
import { badgeGroups, badgeTotals } from './badges'
import { FlavorCloud } from './FlavorCloud'
import { ProfileSection } from './ProfileSection'
import { recapYears } from './recap'
import { StatsSection } from './StatsSection'
import { type RankItem, tasteSummary } from './taste'
import styles from './TastePage.module.css'

/**
 * 내 취향 (/taste, 구현 계획 4-5·7-2): 요약 수치, 취향 프로필, 향미 구름, 향미·가공 방식 순위, 통계.
 */
export function TastePage() {
  const records = useAllRecords()
  if (records.isPending) return <p role="status">기록을 불러오는 중…</p>
  if (records.isError)
    return (
      <p className={ui.alert} role="alert">
        기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  const t = tasteSummary(records.data)
  const badges = badgeTotals(badgeGroups(records.data))
  const purchasesLink = (
    <Link to="/purchases" className={`${ui.btnSecondary} ${styles.recapLink}`}>
      산 원두 보기
    </Link>
  )

  return (
    <div className={styles.page}>
      <header>
        <p className={styles.kicker}>MY TASTE</p>
        <h1 className={styles.title}>내 취향</h1>
      </header>

      {t.drinks === 0 ? (
        <>
          <p>
            아직 기록이 없어요. <Link to="/new">첫 한 잔을 기록</Link>하면 취향이 쌓이기 시작해요.
          </p>
          {purchasesLink}
        </>
      ) : (
        <>
          <dl className={styles.stats}>
            <div>
              <dt>기록한 잔</dt>
              <dd>{t.drinks}잔</dd>
            </div>
            <div>
              <dt>다녀온 매장</dt>
              <dd>{t.cafes}곳</dd>
            </div>
            <div>
              <dt>평균 점수</dt>
              <dd>{t.avgStars?.toFixed(1) ?? '–'}</dd>
            </div>
            <div>
              <dt>자세한 기록</dt>
              <dd>{t.detailed}잔</dd>
            </div>
          </dl>
          <div className={styles.links}>
            <Link to="/taste/recap" className={`${ui.btnSecondary} ${styles.recapLink}`}>
              {recapYears(records.data)[0]}년 커피 결산 보기
            </Link>
            <Link to="/taste/badges" className={`${ui.btnSecondary} ${styles.recapLink}`}>
              수집 배지 {badges.earned}/{badges.all}
            </Link>
            {purchasesLink}
          </div>
          <ProfileSection records={records.data} />
          <FlavorCloud records={records.data} />
          <Ranking
            title="자주 고른 향미"
            items={t.flavors}
            empty="자세한 기록에서 향미를 고르면 여기에 순위가 생겨요."
          />
          <Ranking
            title="자주 마신 가공 방식"
            items={t.processes}
            empty="자세한 기록에 원두의 가공 방식을 적으면 여기에 순위가 생겨요."
          />
          <StatsSection records={records.data} />
        </>
      )}
    </div>
  )
}

function Ranking({ title, items, empty }: { title: string; items: RankItem[]; empty: string }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <section className={`${ui.panel} ${styles.rank}`} aria-label={title}>
      <h2 className={styles.rankTitle}>{title}</h2>
      {items.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ol className={styles.list}>
          {items.map((i) => (
            <li key={i.label} className={styles.item}>
              <span className={styles.label}>{i.label}</span>
              <span className={styles.track} aria-hidden="true">
                <span className={styles.bar} style={{ width: `${(i.count / max) * 100}%` }} />
              </span>
              <span className={styles.count}>
                {i.count}잔{i.avgStars !== null && ` · 평균 ${i.avgStars.toFixed(1)}`}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

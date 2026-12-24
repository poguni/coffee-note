import { Link } from 'react-router'
import ui from '../../components/ui.module.css'
import { jaLang } from '../../lib/places'
import type { DrinkRecord } from '../record/types'
import { countryVisits, monthlyVisits, spending, topCafes } from './stats'
import styles from './TastePage.module.css'

const countText = (kr: number, jp: number) =>
  [kr > 0 && `한국 ${kr}번`, jp > 0 && `일본 ${jp}번`].filter(Boolean).join(' · ') || '없음'

/** 통계 (PRD A-04): 국가별·월별 방문, 원·엔 지출, 많이 간 매장 */
export function StatsSection({ records }: { records: DrinkRecord[] }) {
  const months = monthlyVisits(records)
  const max = Math.max(1, ...months.map((m) => m.kr + m.jp))
  const country = countryVisits(records)
  const spent = spending(records)
  const cafes = topCafes(records)
  return (
    <>
      <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="visits-title">
        <h2 id="visits-title" className={styles.rankTitle}>
          월별 방문
        </h2>
        <p className={styles.legend}>
          <span className={styles.legendItem}>
            <span className={styles.krKey} aria-hidden="true" />
            한국 모두 {country.kr}번
          </span>
          <span className={styles.legendItem}>
            <span className={styles.jpKey} aria-hidden="true" />
            일본 모두 {country.jp}번
          </span>
        </p>
        <ul className={styles.months} aria-label="최근 12개월 방문">
          {months.map(({ key, kr, jp }) => {
            const [y, m] = key.split('-').map(Number)
            return (
              <li key={key} className={styles.month}>
                <span className={styles.monthLabel}>
                  {y}년 {m}월
                </span>
                <span className={styles.monthBar} aria-hidden="true">
                  {kr > 0 && (
                    <span className={styles.krBar} style={{ width: `${(kr / max) * 100}%` }} />
                  )}
                  {jp > 0 && (
                    <span className={styles.jpBar} style={{ width: `${(jp / max) * 100}%` }} />
                  )}
                </span>
                <span className={styles.count}>{countText(kr, jp)}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="spending-title">
        <h2 id="spending-title" className={styles.rankTitle}>
          음료 지출
        </h2>
        {spent.length === 0 ? (
          <p className={styles.empty}>자세한 기록에 가격을 적으면 원과 엔을 따로 더해 드려요.</p>
        ) : (
          <dl className={styles.stats}>
            {spent.map(({ code, total, drinks }) => (
              <div key={code}>
                <dt>{code === 'JPY' ? '일본 엔' : '한국 원'}</dt>
                <dd>
                  {total.toLocaleString('ko-KR')}
                  {code === 'JPY' ? '엔' : '원'}
                </dd>
                <dd className={styles.statSub}>
                  가격을 적은 {drinks}잔 · 한 잔 평균{' '}
                  {Math.round(total / drinks).toLocaleString('ko-KR')}
                  {code === 'JPY' ? '엔' : '원'}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="cafes-title">
        <h2 id="cafes-title" className={styles.rankTitle}>
          많이 간 매장
        </h2>
        <ol className={styles.cafes}>
          {cafes.map(({ cafe, visits }) => (
            <li key={cafe.id}>
              <Link to={`/cafes/${cafe.id}`} className={styles.cafeLink}>
                <span lang={jaLang(cafe.name)}>{cafe.name}</span>
                {cafe.name_alias && <span> ({cafe.name_alias})</span>}
              </Link>
              <span className={styles.count}>
                {cafe.country === 'JP' ? '일본' : '한국'} · {visits}번
              </span>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

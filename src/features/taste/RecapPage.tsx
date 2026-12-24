import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { RecordCard } from '../../components/RecordCard/RecordCard'
import ui from '../../components/ui.module.css'
import { jaLang } from '../../lib/places'
import { useAllRecords, useCoverUrls } from '../record/api'
import type { DrinkRecord } from '../record/types'
import { ShareCardDialog } from '../share/ShareCardDialog'
import { type Recap, recapYears, yearRecap } from './recap'
import styles from './TastePage.module.css'

/** 연말 결산 (/taste/recap?year=2026, PRD A-05): 올해의 커피·카페, 다녀온 도시, 자주 고른 향미 */
export function RecapPage() {
  const records = useAllRecords()
  if (records.isPending) return <p role="status">기록을 불러오는 중…</p>
  if (records.isError)
    return (
      <p className={ui.alert} role="alert">
        기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  return <RecapView records={records.data} />
}

function RecapView({ records }: { records: DrinkRecord[] }) {
  const [params, setParams] = useSearchParams()
  const [sharing, setSharing] = useState(false)
  const years = recapYears(records)
  // 주소의 해에 기록이 없으면 가장 최근 해
  const asked = Number(params.get('year'))
  const year = years.includes(asked) ? asked : years[0]
  const recap = year === undefined ? null : yearRecap(records, year)

  return (
    <div className={styles.page}>
      <Link to="/taste" className={styles.back}>
        ← 내 취향
      </Link>
      <header>
        <p className={styles.kicker}>YEAR IN COFFEE</p>
        <h1 className={styles.title}>{recap ? `${recap.year}년 커피 결산` : '커피 결산'}</h1>
      </header>
      {recap ? (
        <>
          <div className={styles.recapBar}>
            {years.length > 1 && (
              <label className={styles.yearPick}>
                <span className={ui.label}>연도</span>
                <select
                  className={ui.input}
                  value={recap.year}
                  onChange={(e) => setParams({ year: e.target.value }, { replace: true })}
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}년
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button type="button" className={ui.btnPrimary} onClick={() => setSharing(true)}>
              공유 카드 만들기
            </button>
          </div>
          <RecapBody recap={recap} />
          {sharing && (
            <ShareCardDialog content={{ kind: 'recap', recap }} onClose={() => setSharing(false)} />
          )}
        </>
      ) : (
        <p>
          아직 기록이 없어요. <Link to="/new">첫 한 잔을 기록</Link>하면 한 해의 커피를 모아 드려요.
        </p>
      )}
    </div>
  )
}

function RecapBody({ recap }: { recap: Recap }) {
  const covers = useCoverUrls(recap.topDrinks)
  const [best, ...others] = recap.topDrinks
  const { cafe, visits, avgStars } = recap.topCafe
  const maxVisits = recap.cities[0].visits
  const card = (r: DrinkRecord) => (
    <RecordCard key={r.id} record={r} photoUrl={r.cover ? covers[r.cover.thumb_path] : undefined} />
  )
  return (
    <>
      {recap.year === new Date().getFullYear() && (
        <p className={ui.notice}>아직 한 해가 끝나지 않아, 기록을 더하면 결산도 바뀌어요.</p>
      )}
      <dl className={styles.stats}>
        <div>
          <dt>기록한 잔</dt>
          <dd>{recap.drinks}잔</dd>
        </div>
        <div>
          <dt>다녀온 매장</dt>
          <dd>{recap.cafes}곳</dd>
        </div>
        <div>
          <dt>평균 점수</dt>
          <dd>{recap.avgStars?.toFixed(1) ?? '–'}</dd>
        </div>
        {recap.spent.map(({ code, total }) => (
          <div key={code}>
            <dt>음료 지출 ({code === 'JPY' ? '엔' : '원'})</dt>
            <dd>
              {total.toLocaleString('ko-KR')}
              {code === 'JPY' ? '엔' : '원'}
            </dd>
          </div>
        ))}
      </dl>

      <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="best-drink">
        <h2 id="best-drink" className={styles.rankTitle}>
          올해의 커피
        </h2>
        {card(best)}
        {others.length > 0 && (
          <>
            <h3 className={styles.recapSub}>그다음으로 좋았던 커피</h3>
            {others.map(card)}
          </>
        )}
        <p className={styles.empty}>
          종합 점수가 높은 순이에요. 점수가 같으면 다시 주문하고 싶은 잔, 최근에 마신 잔이 앞서요.
        </p>
      </section>

      <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="best-cafe">
        <h2 id="best-cafe" className={styles.rankTitle}>
          올해의 카페
        </h2>
        <Link to={`/cafes/${cafe.id}`} className={`${styles.cafeLink} ${styles.sentence}`}>
          <span lang={jaLang(cafe.name)}>{cafe.name}</span>
          {cafe.name_alias && <span> ({cafe.name_alias})</span>}
        </Link>
        <p className={styles.empty}>
          {visits}번 방문
          {avgStars !== null && ` · 평균 ${avgStars.toFixed(1)}`}
        </p>
        <p className={styles.empty}>
          가장 자주 간 곳이에요. 방문 수가 같으면 평균 점수가 높은 곳을 골라요.
        </p>
      </section>

      <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="recap-cities">
        <h2 id="recap-cities" className={styles.rankTitle}>
          다녀온 도시
        </h2>
        <p className={styles.legend}>
          <span className={styles.legendItem}>
            <span className={styles.krKey} aria-hidden="true" />
            한국 {recap.visits.kr}번
          </span>
          <span className={styles.legendItem}>
            <span className={styles.jpKey} aria-hidden="true" />
            일본 {recap.visits.jp}번
          </span>
        </p>
        <ol className={styles.list}>
          {recap.cities.map((c) => (
            <li key={`${c.country}-${c.label}`} className={styles.item}>
              <span className={styles.label} lang={jaLang(c.label)}>
                {c.label}
              </span>
              <span className={styles.monthBar} aria-hidden="true">
                <span
                  className={c.country === 'JP' ? styles.jpBar : styles.krBar}
                  style={{ width: `${(c.visits / maxVisits) * 100}%` }}
                />
              </span>
              <span className={styles.count}>
                {c.visits}번 · 매장 {c.cafes}곳
              </span>
            </li>
          ))}
        </ol>
        <Link to="/map?tab=all" className={styles.recapLink}>
          한일 지도에서 보기
        </Link>
      </section>

      <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="recap-flavors">
        <h2 id="recap-flavors" className={styles.rankTitle}>
          자주 고른 향미
        </h2>
        {recap.flavors.length > 0 ? (
          <p className={styles.sentence}>
            {recap.flavors.map((f) => `${f.label} ${f.count}잔`).join(' · ')}
          </p>
        ) : (
          <p className={styles.empty}>자세한 기록에서 향미를 고르면 여기에 보여요.</p>
        )}
      </section>

      <Link
        to={`/records?from=${recap.year}-01-01&to=${recap.year}-12-31`}
        className={`${ui.btnSecondary} ${styles.recapLink}`}
      >
        {recap.year}년 기록 모두 보기
      </Link>
    </>
  )
}

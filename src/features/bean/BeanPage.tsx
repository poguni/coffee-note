import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { HelpSheet } from '../../components/HelpSheet/HelpSheet'
import { RecordCard } from '../../components/RecordCard/RecordCard'
import ui from '../../components/ui.module.css'
import { servedLabel } from '../../content/drinks'
import { INTENSITY_KEYS, evalItem, levelText } from '../../content/evalItems'
import { shortDate } from '../../lib/dates'
import { jaLang } from '../../lib/places'
import { average, formatStars } from '../../lib/score'
import page from '../cafe/CafePage.module.css'
import { BeanFacts, type OpenHelp } from '../drink/BeanFacts'
import { useAllRecords, useCoverUrls } from '../record/api'
import type { DrinkRecord } from '../record/types'
import styles from './BeanPage.module.css'
import { beanLabel, groupBeans, type BeanUse } from './beans'

/** 원두 상세 (/beans/:id, PRD L-05, 구현 계획 6-2): 같은 원두를 마신 기록을 모아 매장끼리 비교 */
export function BeanPage() {
  const { id } = useParams()
  const records = useAllRecords()
  if (records.isPending) return <p role="status">원두를 불러오는 중…</p>
  if (records.isError)
    return (
      <p className={ui.alert} role="alert">
        원두를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  const use = groupBeans(records.data).find((b) => b.bean.id === id)
  if (!use)
    return (
      <div className={page.page}>
        <h1 className={page.title}>원두를 찾지 못했어요</h1>
        <Link to="/" className={ui.btnSecondary}>
          홈으로
        </Link>
      </div>
    )
  return <BeanView use={use} />
}

function BeanView({ use: { bean, records } }: { use: BeanUse }) {
  const [open, setOpen] = useState<OpenHelp | null>(null)
  const photos = useCoverUrls(records)
  const avg = average(records.map((r) => r.stars))
  return (
    <div className={page.page}>
      <header className={page.header}>
        <p className={page.kicker}>원두</p>
        <h1 className={page.title}>{beanLabel(bean)}</h1>
      </header>

      <dl className={page.stats}>
        <div>
          <dt>마신 잔</dt>
          <dd>{records.length}잔</dd>
        </div>
        <div>
          <dt>마신 매장</dt>
          <dd>{new Set(records.map((r) => r.cafe.id)).size}곳</dd>
        </div>
        <div>
          <dt>평균 점수</dt>
          <dd>{avg === null ? '–' : formatStars(avg)}</dd>
        </div>
      </dl>

      <section aria-labelledby="bean-facts" className={`${ui.panel} ${page.records}`}>
        <h2 id="bean-facts" className={page.sectionTitle}>
          원두 정보
        </h2>
        <BeanFacts bean={bean} onOpen={setOpen} />
      </section>

      {records.length > 1 && <Compare records={records} />}

      <section aria-labelledby="bean-records" className={page.records}>
        <h2 id="bean-records" className={page.sectionTitle}>
          이 원두로 마신 기록
        </h2>
        <ul className={page.cards}>
          {records.map((r) => (
            <li key={r.id}>
              <RecordCard record={r} photoUrl={r.cover ? photos[r.cover.thumb_path] : undefined} />
            </li>
          ))}
        </ul>
      </section>

      {open && (
        <HelpSheet
          key={open.key}
          content={open.content}
          current={open.current}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}

/** 비교표: 열은 기록(최신순), 행은 점수·추출·강도. 어느 기록에도 값이 없는 행은 빼고, 많으면 옆으로 넘겨 봅니다 */
function Compare({ records }: { records: DrinkRecord[] }) {
  const rows: { label: string; cell: (r: DrinkRecord) => ReactNode }[] = [
    { label: '점수', cell: (r) => <strong>{formatStars(r.stars)}</strong> },
    {
      label: '추출',
      cell: (r) =>
        [servedLabel(r.drinkType, r.brewMethod), r.temperature?.toUpperCase()]
          .filter(Boolean)
          .join(' · ') || null,
    },
    ...INTENSITY_KEYS.map((k) => {
      const item = evalItem(k)
      return {
        label: item.label,
        cell: (r: DrinkRecord) =>
          r.intensity[k] ? `${r.intensity[k]} · ${levelText(item.levels, r.intensity[k])}` : null,
      }
    }),
  ]
  return (
    <section aria-labelledby="bean-compare" className={page.records}>
      <h2 id="bean-compare" className={page.sectionTitle}>
        한눈에 비교
      </h2>
      <div className={styles.scroll} role="region" aria-label="기록 비교표" tabIndex={0}>
        <table className={styles.table}>
          <thead>
            <tr>
              <td />
              {records.map((r) => (
                <th key={r.id} scope="col">
                  <span lang={jaLang(r.cafe.name)}>{r.cafe.name}</span>
                  <span className={styles.date}>{shortDate(r.visitedAt)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((row) => records.some((r) => row.cell(r) !== null))
              .map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {records.map((r) => (
                    <td key={r.id}>{row.cell(r) ?? '–'}</td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

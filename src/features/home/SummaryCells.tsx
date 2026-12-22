import { useTheme } from '../../theme/ThemeContext'
import { useAllRecords } from '../record/api'
import { homeSummary, monthDiffText } from './summary'
import styles from './SummaryCells.module.css'

/** 브루 랩의 작은 막대 두 개 (예: 지난달·이번달). 숫자는 옆 글자가 알려 주므로 그림은 낭독하지 않습니다 */
function Bars({ items }: { items: [string, number][] }) {
  const max = Math.max(1, ...items.map(([, v]) => v))
  return (
    <span className={styles.bars} aria-hidden="true">
      {items.map(([label, v]) => (
        <span key={label} className={styles.barRow}>
          <span className={styles.barLabel}>{label}</span>
          <span className={styles.barTrack}>
            <span className={styles.bar} style={{ width: `${(v / max) * 100}%` }} />
          </span>
        </span>
      ))}
    </span>
  )
}

/**
 * 데스크톱 홈 요약 4칸 (구현 계획 4-4, 시안 데스크톱 홈):
 * 이번 달 방문(지난달 대비), 기록한 잔(자세한 기록 수), 한국·일본(방문한 도시 수), 자주 고른 향미.
 */
export function SummaryCells() {
  const { theme } = useTheme()
  const { data } = useAllRecords()
  if (!data || data.length === 0) return null
  const s = homeSummary(data)
  const lab = theme === 'lab'

  return (
    <section aria-label="기록 요약">
      <dl className={styles.cells}>
        <div className={styles.cell}>
          <dt>이번 달 방문</dt>
          <dd className={styles.value}>{s.thisMonth}번</dd>
          <dd className={styles.sub}>{monthDiffText(s.thisMonth, s.lastMonth)}</dd>
          {lab && (
            <dd>
              <Bars
                items={[
                  ['지난달', s.lastMonth],
                  ['이번 달', s.thisMonth],
                ]}
              />
            </dd>
          )}
        </div>
        <div className={styles.cell}>
          <dt>기록한 잔</dt>
          <dd className={styles.value}>{s.drinks}잔</dd>
          <dd className={styles.sub}>자세한 기록 {s.detailed}잔</dd>
          {lab && (
            <dd>
              <Bars
                items={[
                  ['자세히', s.detailed],
                  ['전체', s.drinks],
                ]}
              />
            </dd>
          )}
        </div>
        <div className={styles.cell}>
          <dt>한국 · 일본</dt>
          <dd className={styles.value}>
            한국 {s.kr.cities} · 일본 {s.jp.cities}
          </dd>
          <dd className={styles.sub}>방문한 도시 수 · 매장 {s.kr.cafes + s.jp.cafes}곳</dd>
          {lab && (
            <dd>
              <Bars
                items={[
                  ['KR', s.kr.cafes],
                  ['JP', s.jp.cafes],
                ]}
              />
            </dd>
          )}
        </div>
        <div className={styles.cell}>
          <dt>자주 고른 향미</dt>
          <dd className={styles.value}>{s.topFlavor?.label ?? '아직 없어요'}</dd>
          <dd className={styles.sub}>
            {s.topFlavor ? `${s.topFlavor.count}번 골랐어요` : '자세한 기록에서 향미를 골라 보세요'}
          </dd>
        </div>
      </dl>
    </section>
  )
}

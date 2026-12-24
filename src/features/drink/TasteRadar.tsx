import { useId, useState } from 'react'
import { averageIntensity, MIN_AXES, ratedAxes } from '../../components/RadarChart/radar'
import { RadarChart } from '../../components/RadarChart/RadarChart'
import ui from '../../components/ui.module.css'
import { shortDate } from '../../lib/dates'
import { useAllRecords } from '../record/api'
import type { DrinkRecord } from '../record/types'
import styles from './TasteRadar.module.css'

/** 내 평균을 견주려면 필요한 잔 수 */
const MIN_AVERAGE = 3

const label = (r: DrinkRecord) =>
  `${shortDate(r.visitedAt)} ${r.cafe.name_alias || r.cafe.name} · ${r.name}`

/** 맛 레이더 (PRD A-01, 구현 계획 7-1): 이 잔에 내 평균이나 다른 한 잔을 겹쳐 봅니다 */
export function TasteRadar({ record }: { record: DrinkRecord }) {
  const id = useId()
  const [picked, setPicked] = useState<string | null>(null)
  const { data } = useAllRecords()
  const rated = (data ?? []).filter((r) => ratedAxes(r.intensity) >= MIN_AXES)
  const others = rated.filter((r) => r.id !== record.id)
  const hasAverage = rated.length >= MIN_AVERAGE
  const choice = picked ?? (hasAverage ? 'average' : 'none')
  const other = others.find((r) => r.id === choice)
  const compare =
    choice === 'average' && hasAverage
      ? { name: '내 평균', values: averageIntensity(rated.map((r) => r.intensity)) }
      : other
        ? { name: label(other), values: other.intensity }
        : null

  return (
    <div className={styles.radar}>
      <RadarChart main={{ name: '이 잔', values: record.intensity }} compare={compare} />
      {others.length > 0 && (
        <div className={ui.field}>
          <label htmlFor={id} className={ui.label}>
            겹쳐 비교하기
          </label>
          <select
            id={id}
            className={ui.input}
            value={choice}
            onChange={(e) => setPicked(e.target.value)}
          >
            <option value="none">비교 안 함</option>
            {hasAverage && <option value="average">내 평균 ({rated.length}잔)</option>}
            {others.map((r) => (
              <option key={r.id} value={r.id}>
                {label(r)}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

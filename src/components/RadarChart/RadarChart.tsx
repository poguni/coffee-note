import { INTENSITY_KEYS, evalItem } from '../../content/evalItems'
import { axisPoint, type Intensity } from './radar'
import styles from './RadarChart.module.css'

const CX = 160
const CY = 128
const R = 82

interface Series {
  name: string
  values: Intensity
}

/** 평가한 항목만 이은 다각형 (비워 둔 항목을 0점처럼 그리지 않게) */
function shape(values: Intensity): [number, number][] {
  return INTENSITY_KEYS.flatMap((k, i) =>
    typeof values[k] === 'number' ? [axisPoint(i, (R * values[k]) / 5, CX, CY)] : [],
  )
}
const points = (list: [number, number][]) =>
  list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

const describe = ({ name, values }: Series) =>
  `${name}: ${INTENSITY_KEYS.filter((k) => typeof values[k] === 'number')
    .map((k) => `${evalItem(k).label} ${values[k]}`)
    .join(', ')}`

/**
 * 맛 레이더 (PRD A-01): 강도 6항목(1~5). 비교할 것이 있으면 점선으로 겹쳐 그립니다.
 * 색만으로 구분하지 않게 비교는 점선·속 빈 점으로 그리고, 항목 이름 아래에 두 값을 함께 적습니다.
 */
export function RadarChart({ main, compare }: { main: Series; compare?: Series | null }) {
  const mainShape = shape(main.values)
  const compareShape = compare ? shape(compare.values) : []
  return (
    <figure className={styles.figure}>
      <svg
        className={styles.svg}
        viewBox="0 0 320 262"
        role="img"
        aria-label={`맛 레이더. ${[main, compare].flatMap((s) => (s ? [describe(s)] : [])).join('. ')}`}
      >
        {[1, 2, 3, 4, 5].map((level) => (
          <polygon
            key={level}
            className={styles.grid}
            points={points(INTENSITY_KEYS.map((_, i) => axisPoint(i, (R * level) / 5, CX, CY)))}
          />
        ))}
        {INTENSITY_KEYS.map((k, i) => {
          const [x, y] = axisPoint(i, R, CX, CY)
          return <line key={k} className={styles.grid} x1={CX} y1={CY} x2={x} y2={y} />
        })}
        <polygon className={styles.main} points={points(mainShape)} />
        {compare && <polygon className={styles.compare} points={points(compareShape)} />}
        {mainShape.map(([x, y]) => (
          <circle key={`${x},${y}`} className={styles.mainDot} cx={x} cy={y} r="4" />
        ))}
        {compareShape.map(([x, y]) => (
          <circle key={`${x},${y}`} className={styles.compareDot} cx={x} cy={y} r="3.5" />
        ))}
        {INTENSITY_KEYS.map((k, i) => {
          const [x, y] = axisPoint(i, R + 14, CX, CY)
          const anchor = i % 3 === 0 ? 'middle' : i < 3 ? 'start' : 'end'
          const top = i === 0 ? y - 18 : i === 3 ? y + 6 : y - 2
          return (
            <text key={k} textAnchor={anchor} className={styles.axis}>
              <tspan x={x} y={top}>
                {evalItem(k).label}
              </tspan>
              <tspan x={x} y={top + 16} className={styles.value}>
                {main.values[k] ?? '–'}
                {compare && ` / ${compare.values[k] ?? '–'}`}
              </tspan>
            </text>
          )
        })}
      </svg>
      {compare && (
        <figcaption className={styles.legend}>
          {[main, compare].map((s, i) => (
            <span key={i} className={styles.legendItem}>
              <span className={i === 0 ? styles.mainKey : styles.compareKey} aria-hidden="true" />
              {s.name}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  )
}

import { useRef, type KeyboardEvent } from 'react'
import { levelText } from '../../content/evalItems'
import { useTheme } from '../../theme/ThemeContext'
import { BeanIcon } from '../ScoreBadge/BeanIcon'
import styles from './IntensityMeter.module.css'

const STEPS = [1, 2, 3, 4, 5] as const

interface MeterProps {
  /** 1~5 (없으면 비어 있음) */
  value: number | null | undefined
  /** 항목 이름 (예: 바디) */
  label: string
  /** 1~5단계 설명 (예: 바디 2단계 = 진한 차) */
  levels: readonly string[]
}

function Mark({ on }: { on: boolean }) {
  const { theme } = useTheme()
  if (theme === 'roastery') return <BeanIcon state={on ? 'full' : 'off'} size={24} />
  return <span className={styles.mark} data-on={on || undefined} aria-hidden="true" />
}

/**
 * 강도 표시 (DESIGN.md 6.1, PRD E-02): "개수 = 강도".
 * roastery 원두 / lab 막대 칸 + 숫자 / kissaten 빛나는 점. 화면 낭독기는 "바디 2단계, 진한 차"로 읽습니다.
 */
export function IntensityMeter({ value, label, levels }: MeterProps) {
  const { theme } = useTheme()
  const text = levelText(levels, value)
  return (
    <span
      className={styles.meter}
      role="img"
      aria-label={value ? `${label} ${value}단계, ${text}` : `${label} 기록 안 함`}
    >
      {STEPS.map((n) => (
        <Mark key={n} on={Boolean(value && n <= value)} />
      ))}
      {theme === 'lab' && (
        <span className={styles.number} aria-hidden="true">
          {value ?? '–'}
        </span>
      )}
    </span>
  )
}

/**
 * 강도 입력 (DESIGN.md 6.1, 구현 계획 3장 7): 아이콘을 눌러 단계를 고르고, 같은 단계를 다시 누르면 비웁니다.
 * radiogroup이라 방향키로 바꿀 수 있습니다 (선택 입력이므로 아무것도 고르지 않아도 됨).
 */
export function IntensityInput({
  value,
  label,
  levels,
  onChange,
  describedBy,
}: MeterProps & { onChange: (value: number | null) => void; describedBy?: string }) {
  const { theme } = useTheme()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  // 고른 단계(없으면 1단계)만 Tab으로 들어옵니다
  const focusable = value ?? 1

  function onKeyDown(e: KeyboardEvent, n: number) {
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowUp'
        ? Math.min(5, n + 1)
        : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? Math.max(1, n - 1)
          : e.key === 'Home'
            ? 1
            : e.key === 'End'
              ? 5
              : null
    if (next === null) return
    e.preventDefault()
    onChange(next)
    refs.current[next - 1]?.focus()
  }

  return (
    <span
      className={`${styles.meter} ${styles.input}`}
      role="radiogroup"
      aria-label={label}
      aria-describedby={describedBy}
    >
      {STEPS.map((n) => (
        <button
          key={n}
          ref={(el) => {
            refs.current[n - 1] = el
          }}
          type="button"
          role="radio"
          className={styles.step}
          aria-checked={value === n}
          aria-label={`${n}단계, ${levels[n - 1]}`}
          tabIndex={n === focusable ? 0 : -1}
          onClick={() => onChange(value === n ? null : n)}
          onKeyDown={(e) => onKeyDown(e, n)}
        >
          <Mark on={Boolean(value && n <= value)} />
        </button>
      ))}
      {theme === 'lab' && (
        <span className={styles.number} aria-hidden="true">
          {value ?? '–'}
        </span>
      )}
    </span>
  )
}

import {
  beanState,
  formatStars,
  MAX_STARS,
  pickStars,
  scoreWord,
  type Stars,
} from '../../lib/score'
import { useTheme } from '../../theme/ThemeContext'
import { BeanIcon } from './BeanIcon'
import { ScoreBadge } from './ScoreBadge'
import styles from './ScoreInput.module.css'

interface ScoreInputProps {
  value: Stars
  onChange: (stars: Stars) => void
  /** 질문 제목의 id (그룹 이름) */
  labelledBy: string
  invalid?: boolean
  describedBy?: string
}

/**
 * 종합 점수 입력 (PRD E-01): 누른 칸까지 채우고, 같은 칸을 한 번 더 누르면 0.5점 낮아집니다.
 * roastery 원두 / lab 칸 / kissaten 빛나는 점. 옆에 현재 점수(ScoreBadge)를 보여 줍니다.
 */
export function ScoreInput({ value, onChange, labelledBy, invalid, describedBy }: ScoreInputProps) {
  const { theme } = useTheme()
  return (
    <div className={styles.wrap}>
      <div
        className={styles.cells}
        role="group"
        aria-labelledby={labelledBy}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      >
        {Array.from({ length: MAX_STARS }, (_, i) => {
          const bean = i + 1
          const state = beanState(value, bean)
          return (
            <button
              key={bean}
              type="button"
              className={styles.cell}
              data-state={state}
              aria-pressed={state !== 'off'}
              aria-label={`${bean}점 주기 (한 번 더 누르면 ${bean - 0.5}점)`}
              onClick={() => onChange(pickStars(value, bean))}
            >
              {theme === 'roastery' ? (
                <BeanIcon state={state} size={34} />
              ) : (
                <span className={styles.mark} aria-hidden="true" />
              )}
            </button>
          )
        })}
      </div>
      {theme !== 'roastery' && <p className={styles.hint}>같은 칸을 한 번 더 누르면 0.5점</p>}
      <div className={styles.current} aria-live="polite">
        {value > 0 && theme === 'roastery' ? (
          // 시안 A: 원두 줄은 이미 왼쪽에 있으므로 큰 숫자 아래에 손글씨 평가어만
          <span className={styles.stacked} aria-hidden="true">
            <span className={styles.stackedNum}>{formatStars(value)}</span>
            <span className={styles.stackedWord}>{scoreWord(value)}</span>
          </span>
        ) : value > 0 ? (
          <ScoreBadge stars={value} />
        ) : (
          <span className={styles.empty}>점수를 골라 주세요</span>
        )}
        <span className="sr-only">
          {value > 0 ? `${formatStars(value)}점, ${scoreWord(value)}` : ''}
        </span>
      </div>
    </div>
  )
}

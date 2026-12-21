import { useId } from 'react'
import { HelpButton } from '../../components/HelpSheet/HelpSheet'
import { IntensityInput } from '../../components/IntensityMeter/IntensityMeter'
import { levelText, type EvalItem } from '../../content/evalItems'
import styles from './VisitEditPage.module.css'

/**
 * 평가 한 줄 (PRD E-02, 6.2·6.4): 항목 이름 + ⓘ + 강도 입력 + 지금 단계 설명.
 * 입문 모드면 항목 아래에 한 줄 힌트(뜻)를 늘 보여 주고, 끄면 ⓘ만 남깁니다.
 */
export function EvalRow({
  item,
  value,
  onChange,
  beginner,
  helpOpen,
  onHelp,
}: {
  item: EvalItem
  value: number | null
  onChange: (value: number | null) => void
  beginner: boolean
  helpOpen: boolean
  onHelp: () => void
}) {
  const hintId = useId()
  const text = levelText(item.levels, value)
  return (
    <div className={styles.evalRow}>
      <div className={styles.evalHead}>
        <span className={styles.evalLabel}>{item.label}</span>
        <HelpButton label={item.label} open={helpOpen} onClick={onHelp} />
      </div>
      <IntensityInput
        value={value}
        label={item.label}
        levels={item.levels}
        onChange={onChange}
        describedBy={beginner ? hintId : undefined}
      />
      <span className={styles.levelText} aria-live="polite">
        {text ?? (beginner ? '눌러서 골라요' : '')}
      </span>
      {beginner && (
        <p id={hintId} className={styles.evalHint}>
          {item.summary}
        </p>
      )}
    </div>
  )
}

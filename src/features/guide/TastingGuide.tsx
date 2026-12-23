import { useEffect, useId, useRef, useState } from 'react'
import { Dialog } from '../../components/Dialog/Dialog'
import ui from '../../components/ui.module.css'
import { TASTING_GUIDE } from '../../content/tastingGuide'
import { markGuideSeen } from './guideSeen'
import styles from './TastingGuide.module.css'

/** 처음 시음 가이드: 커피를 맛보는 5단계 카드 (PRD 6.5, H-05). 닫으면 이 기기에서 본 것으로 기억합니다 */
export function TastingGuide({ onClose }: { onClose: () => void }) {
  const id = useId()
  const [step, setStep] = useState(0)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const card = TASTING_GUIDE[step]
  const isLast = step === TASTING_GUIDE.length - 1

  // 처음 열 때와 카드를 넘길 때마다 카드 제목부터 읽게 합니다
  useEffect(() => titleRef.current?.focus(), [step])

  function close() {
    markGuideSeen()
    onClose()
  }

  return (
    <Dialog labelledBy={id} onClose={close} size="compact">
      <div className={styles.guide}>
        <p id={id} className={styles.kicker}>
          커피를 맛보는 5단계
        </p>
        <span className={styles.number} aria-hidden="true">
          {step + 1}
        </span>
        <h2 ref={titleRef} tabIndex={-1} className={styles.title}>
          <span className="sr-only">
            {TASTING_GUIDE.length}장 중 {step + 1}장.{' '}
          </span>
          {card.title}
        </h2>
        <p className={styles.text}>{card.text}</p>
        <div className={styles.dots} aria-hidden="true">
          {TASTING_GUIDE.map((c, i) => (
            <span key={c.title} data-on={i === step || undefined} />
          ))}
        </div>
        <div className={styles.actions}>
          {step > 0 && (
            <button type="button" className={ui.btnSecondary} onClick={() => setStep(step - 1)}>
              이전
            </button>
          )}
          {!isLast && (
            <button type="button" className={ui.btnSecondary} onClick={close}>
              건너뛰기
            </button>
          )}
          <button
            type="button"
            className={ui.btnPrimary}
            onClick={() => (isLast ? close() : setStep(step + 1))}
          >
            {isLast ? '시작하기' : '다음'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

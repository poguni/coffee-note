import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import styles from './Chip.module.css'

const LONG_PRESS_MS = 500
const TIP_MS = 2500

/**
 * 켜고 끄는 칩. tip이 있으면 길게 눌렀을 때 짧은 말풍선을 보여 줍니다 (PRD 6.2).
 * 길게 누른 뒤 손을 떼도 칩은 바뀌지 않습니다. 키보드로 칩에 오면 말풍선을 보여 주고, 화면 낭독기에는 설명으로 읽힙니다.
 */
export function Chip({
  pressed,
  onToggle,
  tip,
  color,
  children,
}: {
  pressed: boolean
  onToggle: () => void
  tip?: string
  /** 향미 칩처럼 범주별 바탕색 (글자는 어두운 색) */
  color?: string
  children: ReactNode
}) {
  const tipId = useId()
  const [showTip, setShowTip] = useState(false)
  const timer = useRef<number | null>(null)
  const longPressed = useRef(false)

  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => clear, [])
  useEffect(() => {
    if (!showTip) return
    const t = window.setTimeout(() => setShowTip(false), TIP_MS)
    return () => window.clearTimeout(t)
  }, [showTip])

  return (
    <span className={styles.wrap}>
      <button
        type="button"
        className={styles.chip}
        data-colored={color ? true : undefined}
        style={color ? ({ '--chip-color': color } as CSSProperties) : undefined}
        aria-pressed={pressed}
        aria-describedby={tip ? tipId : undefined}
        onPointerDown={() => {
          if (!tip) return
          longPressed.current = false
          clear()
          timer.current = window.setTimeout(() => {
            longPressed.current = true
            setShowTip(true)
          }, LONG_PRESS_MS)
        }}
        onPointerUp={clear}
        onPointerLeave={clear}
        onPointerCancel={clear}
        // 휴대폰에서 길게 누를 때 뜨는 메뉴 대신 말풍선을 보여 줍니다
        onContextMenu={(e) => tip && e.preventDefault()}
        onFocus={(e) => {
          if (tip && e.currentTarget.matches(':focus-visible')) setShowTip(true)
        }}
        onBlur={() => setShowTip(false)}
        onKeyDown={() => {
          // 길게 누른 뒤 click이 오지 않은 기기에서도 키보드 조작은 그대로 받습니다
          longPressed.current = false
        }}
        onClick={() => {
          if (longPressed.current) {
            longPressed.current = false
            return
          }
          onToggle()
        }}
      >
        {children}
      </button>
      {tip && (
        <span id={tipId} role="tooltip" className={showTip ? styles.tip : 'sr-only'}>
          {tip}
        </span>
      )}
    </span>
  )
}

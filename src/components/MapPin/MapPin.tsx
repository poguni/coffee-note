import { useEffect, useRef } from 'react'
import { useTheme } from '../../theme/ThemeContext'
import styles from './MapPin.module.css'

export interface MapPinProps {
  /** 이름표 글자 (roastery·kissaten은 매장 이름, lab은 KR-01 같은 번호) */
  label: string
  /** lab 번호 원 안의 글자 (01, W1) */
  short: string
  /** 화면 낭독용 이름: "모노 로스터스, 서울 성수, 방문 3회" */
  ariaLabel: string
  country: string
  wish: boolean
  /** 방문 횟수에 따른 크기 (1~3) */
  size: 1 | 2 | 3
  /** 평균 점수에 따른 색의 진하기 (kissaten은 밝기) */
  tone: 'high' | 'mid' | 'low'
  selected: boolean
  showLabel: boolean
  onSelect: () => void
}

/**
 * 지도 핀 (DESIGN.md 6.6): roastery 원두, lab 번호 원, kissaten 빛나는 점.
 * 가 보고 싶은 곳은 같은 모양의 속이 빈 점선 핀입니다. 핀은 실제 버튼이라 키보드로 고를 수 있습니다.
 */
export function MapPin({
  label,
  short,
  ariaLabel,
  country,
  wish,
  size,
  tone,
  selected,
  showLabel,
  onSelect,
}: MapPinProps) {
  const { theme } = useTheme()
  const hit = useRef<HTMLButtonElement>(null)
  const select = useRef(onSelect)
  useEffect(() => {
    select.current = onSelect
  })
  // 지도 SDK가 오버레이·마커 안의 클릭을 지도 밖으로 전달하지 않을 수 있어(React는 앱 루트에서 받음),
  // 버튼에 직접 클릭 리스너를 답니다. Enter·스페이스도 버튼의 click으로 들어옵니다.
  useEffect(() => {
    const el = hit.current
    if (!el) return
    const handle = (e: MouseEvent) => {
      // 누른 것이 지도(끌기·확대)로 번지지 않게 합니다
      e.stopPropagation()
      select.current()
    }
    el.addEventListener('click', handle)
    return () => el.removeEventListener('click', handle)
  }, [])
  // 버튼은 투명한 누름 영역이고 핀 모양·이름표는 그 옆에 그립니다.
  // 보이는 글자(번호·이름표)가 버튼 안에 있으면 낭독 이름과 어긋나므로(WCAG 2.5.3) 버튼 밖에 둡니다.
  return (
    <div
      className={styles.pin}
      data-country={country === 'JP' ? 'jp' : 'kr'}
      data-wish={wish || undefined}
      data-size={size}
      data-tone={wish ? undefined : tone}
      data-selected={selected || undefined}
    >
      <span className={styles.mark} aria-hidden="true">
        {theme === 'roastery' ? (
          <svg width="24" height="24" viewBox="0 0 24 24">
            <ellipse
              className={styles.bean}
              cx="12"
              cy="12"
              rx="7"
              ry="10"
              transform="rotate(35 12 12)"
            />
            {!wish && (
              <path className={styles.crease} d="M8.5 6.5 C13 9.5 10.5 14 15.5 17.5" fill="none" />
            )}
          </svg>
        ) : theme === 'lab' ? (
          <span className={styles.num}>{short}</span>
        ) : (
          <span className={styles.light} />
        )}
      </span>
      {(showLabel || selected) && (
        <span className={styles.label} aria-hidden="true">
          {label}
        </span>
      )}
      <button
        type="button"
        className={styles.hit}
        aria-pressed={selected}
        aria-label={ariaLabel}
        ref={hit}
      />
    </div>
  )
}

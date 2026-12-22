import { useRef, type KeyboardEvent } from 'react'
import type { MapTab } from '../../features/settings/api'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import styles from './CountryTabs.module.css'

const ORDER: MapTab[] = ['all', 'kr', 'jp']
const LABELS: Record<MapTab, string> = { all: '전체', kr: '한국', jp: '일본' }

/** 탭 아래 작은 글자: 한국·일본 탭에는 지도 서비스 이름 (DESIGN.md 6.5) */
function subLabel(tab: MapTab, theme: Theme, total: number): string {
  if (theme === 'roastery') return { all: `${total}곳`, kr: '카카오맵', jp: '구글 지도' }[tab]
  if (theme === 'lab') return { all: 'ALL', kr: 'KAKAO', jp: 'GOOGLE' }[tab]
  return { all: 'ALL', kr: 'KAKAO MAP', jp: 'GOOGLE MAPS' }[tab]
}

/**
 * 국가 탭 (DESIGN.md 6.5): 전체 / 한국 / 일본.
 * roastery 기울어진 도장, lab 붙어 있는 세그먼트, kissaten 짐 꼬리표.
 * 방향키·Home·End로 옮기면 바로 그 탭이 열립니다.
 */
export function CountryTabs({
  value,
  onChange,
  panelId,
  total,
  compact = false,
}: {
  value: MapTab
  onChange: (tab: MapTab) => void
  /** 탭이 바꾸는 지도 영역의 id */
  panelId: string
  /** 전체 탭에 보일 매장 수 */
  total: number
  /** 데스크톱 홈 패널처럼 한 줄로 작게 */
  compact?: boolean
}) {
  const { theme } = useTheme()
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  function onKeyDown(e: KeyboardEvent) {
    const i = ORDER.indexOf(value)
    const next =
      e.key === 'ArrowRight'
        ? ORDER[(i + 1) % ORDER.length]
        : e.key === 'ArrowLeft'
          ? ORDER[(i - 1 + ORDER.length) % ORDER.length]
          : e.key === 'Home'
            ? ORDER[0]
            : e.key === 'End'
              ? ORDER[ORDER.length - 1]
              : null
    if (!next) return
    e.preventDefault()
    onChange(next)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="국가 선택"
      className={`${styles.tabs} ${compact ? styles.compact : ''}`}
      onKeyDown={onKeyDown}
    >
      {ORDER.map((tab) => (
        <button
          key={tab}
          ref={(el) => {
            refs.current[tab] = el
          }}
          type="button"
          role="tab"
          id={`${panelId}-tab-${tab}`}
          aria-selected={tab === value}
          aria-controls={panelId}
          tabIndex={tab === value ? 0 : -1}
          className={styles.tab}
          data-tab={tab}
          onClick={() => onChange(tab)}
        >
          {LABELS[tab]}
          <span className={styles.sub}>{subLabel(tab, theme, total)}</span>
        </button>
      ))}
    </div>
  )
}

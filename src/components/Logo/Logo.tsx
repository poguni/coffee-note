import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import styles from './Logo.module.css'

/** 테마 문구 (DESIGN.md 1.3): 로고는 언제나 "커피 노트"가 주인공이고, 테마 문구는 셋째 줄에만 둡니다. */
const THIRD_LINE: Record<Theme, string> = {
  roastery: 'EST. 2026',
  lab: 'BREW LAB',
  kissaten: '珈琲手帳',
}

/** 로고 표시 (시안의 원두 · 비커 · 금박 문장) */
function Mark({ theme }: { theme: Theme }) {
  if (theme === 'lab') {
    return (
      <span className={styles.markBox}>
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M9 3h6 M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3" />
          <path d="M7 15h10" stroke="var(--cn-accent)" />
        </svg>
      </span>
    )
  }
  if (theme === 'kissaten') {
    return (
      <svg className={styles.markSvg} width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
        <g fill="none" stroke="var(--cn-accent)" strokeLinejoin="round">
          <circle cx="26" cy="26" r="24" strokeWidth="1.5" />
          <circle cx="26" cy="26" r="19" strokeWidth="0.8" strokeDasharray="2 3" />
          <path d="M17 20 H35 L30 30 H22 Z M22 30 V34 M30 30 V34 M19 36 H33" strokeWidth="1.6" />
        </g>
      </svg>
    )
  }
  return (
    <span className={styles.markRing}>
      <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
        <ellipse
          cx="12"
          cy="12"
          rx="7"
          ry="10"
          transform="rotate(35 12 12)"
          fill="var(--cn-kr)"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path
          d="M8.5 6.5 C13 9.5 10.5 14 15.5 17.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </svg>
    </span>
  )
}

/**
 * 앱 로고. compact는 모바일 머리글처럼 좁은 곳에서 첫 줄만 보입니다.
 * 왼쪽 메뉴(220px)에서는 둘째 줄과 셋째 줄을 한 줄로 잇지 않습니다 (DESIGN.md 1.3).
 */
export function Logo({ compact = false }: { compact?: boolean }) {
  const { theme } = useTheme()
  return (
    <span className={styles.logo} data-compact={compact || undefined}>
      <Mark theme={theme} />
      <span className={styles.words}>
        <span className={styles.name}>커피 노트</span>
        {!compact && (
          <span className={styles.sub}>
            COFFEE NOTE
            <br />
            <span lang={theme === 'kissaten' ? 'ja' : undefined}>{THIRD_LINE[theme]}</span>
          </span>
        )}
      </span>
    </span>
  )
}

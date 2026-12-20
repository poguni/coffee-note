import { useEffect, useRef, type KeyboardEvent } from 'react'
import { loadThemeFonts } from '../../theme/fonts'
import { useTheme } from '../../theme/ThemeContext'
import { THEMES, THEME_INFO, type Theme } from '../../theme/themes'
import styles from './SettingsPage.module.css'

/**
 * 테마 선택 (DESIGN.md 10장). 카드마다 data-theme을 붙여 그 테마의 토큰으로 미리 보여 줍니다.
 * 고르는 즉시 화면 전체에 적용되고(새로 고침 없음) 계정에 저장됩니다(SettingsSync).
 * 실제 기록 카드 미리보기는 M1(기록 카드)에서 이 자리에 넣습니다.
 */
export function ThemePicker() {
  const { theme, setTheme } = useTheme()
  const cards = useRef<Partial<Record<Theme, HTMLButtonElement | null>>>({})

  // 라디오 그룹 키보드 동작: Tab으로는 선택된 카드 하나에만 들어오고, 방향키로 고릅니다
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = THEMES[(THEMES.indexOf(theme) + step + THEMES.length) % THEMES.length]
    setTheme(next)
    cards.current[next]?.focus()
  }

  // 미리보기 카드가 제 글꼴로 보이도록 세 테마 글꼴을 이 화면에서만 불러옵니다
  useEffect(() => THEMES.forEach(loadThemeFonts), [])

  return (
    <div className={styles.themes} role="radiogroup" aria-label="디자인 테마">
      {THEMES.map((t) => {
        const info = THEME_INFO[t]
        const selected = t === theme
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            ref={(el) => {
              cards.current[t] = el
            }}
            onKeyDown={onKeyDown}
            className={styles.themeCard}
            data-theme={t}
            onClick={() => setTheme(t)}
          >
            <span className={styles.themeName}>
              {info.name}
              {t === 'roastery' && <span className={styles.themeDefault}>기본</span>}
            </span>
            <span className={styles.themeDesc}>{info.description}</span>
            <span className={styles.swatches} aria-hidden="true">
              <span className={styles.swatchKr}>서울</span>
              <span className={styles.swatchJp}>교토</span>
              <span className={styles.swatchBtn}>빠른 기록</span>
            </span>
            {selected && <span className={styles.themeChecked}>사용 중</span>}
          </button>
        )
      })}
    </div>
  )
}

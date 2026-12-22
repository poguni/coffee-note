import { useEffect, useRef, type KeyboardEvent } from 'react'
import { NO_DETAIL } from '../record/defaults'
import { RecordCard } from '../../components/RecordCard/RecordCard'
import type { DrinkRecord } from '../record/types'
import { loadThemeFonts } from '../../theme/fonts'
import { useTheme } from '../../theme/ThemeContext'
import { THEMES, THEME_INFO, type Theme } from '../../theme/themes'
import styles from './SettingsPage.module.css'

/** 미리보기용 기록 (DESIGN.md 10장: 실제 기록 카드로 보여 줌) */
const SAMPLE: DrinkRecord = {
  id: 'sample',
  seq: 42,
  name: '에티오피아 구지',
  drinkType: 'black',
  brewMethod: 'pour_over',
  temperature: 'hot',
  stars: 4.5,
  note: null,
  flavorTags: ['꽃 · 자스민', '시트러스 · 레몬'],
  intensity: { aroma: 4, acidity: 4, sweetness: 3, bitterness: 1, body: 2, finish: 3 },
  visitId: 'sample',
  visitedAt: '2026-12-14',
  isDetailed: true,
  cafe: {
    id: 'sample',
    name: '모노 로스터스',
    name_alias: null,
    country: 'KR',
    city: '서울',
    district: '성수',
    city_en: 'SEOUL',
    address: null,
    road_address: null,
    building_name: null,
    provider: 'manual',
    provider_place_id: null,
    coords_fetched_at: null,
    lat: 37.54,
    lng: 127.05,
    tags: [],
  },
  photos: [],
  cover: null,
  ...NO_DETAIL,
}

/**
 * 테마 선택 (DESIGN.md 10장). 카드마다 data-theme을 붙여 그 테마의 토큰으로 미리 보여 줍니다.
 * 고르는 즉시 화면 전체에 적용되고(새로 고침 없음) 계정에 저장됩니다(SettingsSync).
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
            <span className={styles.preview}>
              <RecordCard record={SAMPLE} theme={t} preview />
            </span>
            {selected && <span className={styles.themeChecked}>사용 중</span>}
          </button>
        )
      })}
    </div>
  )
}

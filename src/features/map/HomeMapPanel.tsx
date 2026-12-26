import { useId, useState } from 'react'
import { Link } from 'react-router'
import { CountryTabs } from '../../components/CountryTabs/CountryTabs'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { type MapTab, useSettings } from '../settings/api'
import { useHereCountryAtOpen } from '../settings/hereCountry'
import { useMapPlaces } from './api'
import { CoffeeMap } from './CoffeeMap'
import { initialTab, journeyPath, placesForTab, visitedCounts } from './places'
import styles from './HomeMapPanel.module.css'

const TITLES: Record<Theme, string> = {
  roastery: '원두 지도',
  lab: '채집 지도',
  kissaten: '밤의 커피 지도',
}

/**
 * 데스크톱 홈의 지도 패널 (구현 계획 3-7, 시안 데스크톱 홈).
 * 다녀온 매장만 그리고, 핀을 누르면 그 매장의 가장 최근 한 잔으로 아래 상세 패널이 바뀝니다.
 */
export function HomeMapPanel({
  selectedCafeId,
  onPickDrink,
}: {
  selectedCafeId: string | null
  onPickDrink: (drinkId: string, cafeId: string) => void
}) {
  const { theme } = useTheme()
  const panelId = useId()
  const settings = useSettings()
  const { here, locating } = useHereCountryAtOpen()
  const [picked, setPicked] = useState<MapTab | null>(null)
  const tab =
    picked ??
    initialTab(settings.data?.lastMapTab ?? null, settings.data?.defaultCountry ?? 'KR', here)
  const places = useMapPlaces()
  const all = places.data ?? []
  const shown = placesForTab(all, tab, false)
  const counts = visitedCounts(all)

  return (
    <section className={styles.panel} aria-labelledby={`${panelId}-title`}>
      <div className={styles.head}>
        <h2 id={`${panelId}-title`} className={styles.title}>
          {TITLES[theme]}
        </h2>
        <CountryTabs
          value={tab}
          onChange={setPicked}
          panelId={panelId}
          total={counts.KR + counts.JP}
          compact
        />
      </div>
      <div className={styles.map}>
        {!settings.isPending && (picked || !locating) && (
          <CoffeeMap
            tab={tab}
            panelId={panelId}
            places={shown}
            selectedId={selectedCafeId}
            embedded
            // 브루 랩은 여정선 없이 (DESIGN.md 6.6)
            journey={theme === 'lab' ? [] : journeyPath(shown)}
            onSelect={(cafeId) => {
              const latest = shown.find((p) => p.cafe.id === cafeId)?.latest
              if (latest) onPickDrink(latest.id, cafeId)
            }}
          />
        )}
      </div>
      <p className={styles.note}>
        한국 {counts.KR}곳 · 일본 {counts.JP}곳을 방문했어요. 핀을 누르면 아래 상세가 바뀌어요.{' '}
        <Link to={locating && !picked ? '/map' : `/map?tab=${tab}`}>크게 보기</Link>
      </p>
    </section>
  )
}

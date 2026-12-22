import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CountryTabs } from '../../components/CountryTabs/CountryTabs'
import ui from '../../components/ui.module.css'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { useAuth } from '../auth/AuthContext'
import { isMapTab, type MapTab, useSaveSettings, useSettings } from '../settings/api'
import { useMapPlaces } from './api'
import { CoffeeMap } from './CoffeeMap'
import { PlaceCard } from './PlaceCard'
import { initialTab, placesForTab, visitedCounts } from './places'
import styles from './MapPage.module.css'

const TITLES: Record<Theme, { title: string; kicker: (kr: number, jp: number) => string }> = {
  roastery: { title: '원두 지도', kicker: (kr, jp) => `한국 ${kr}곳 · 일본 ${jp}곳` },
  lab: { title: '채집 지도', kicker: (kr, jp) => `FIELD MAP · KR ${kr} / JP ${jp}` },
  kissaten: {
    title: '밤의 커피 지도',
    kicker: (kr, jp) => `珈琲地図 · 한국 ${kr}곳 · 일본 ${jp}곳`,
  },
}

/**
 * 한일 지도 (/map?tab=kr|jp|all, 구현 계획 3-4·3-5).
 * 탭은 주소에 남기고, 계정 설정에도 저장해 다음에 열 때 마지막 탭으로 엽니다.
 */
export function MapPage() {
  const { theme } = useTheme()
  const { user } = useAuth()
  const panelId = useId()
  const settings = useSettings()
  const save = useSaveSettings(user?.id)
  const [params, setParams] = useSearchParams()
  const fromUrl = params.get('tab')
  const tab: MapTab = isMapTab(fromUrl)
    ? fromUrl
    : initialTab(settings.data?.lastMapTab ?? null, settings.data?.defaultCountry ?? 'KR')
  const [showWish, setShowWish] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const places = useMapPlaces()

  function changeTab(next: MapTab) {
    setParams({ tab: next }, { replace: true })
    if (next !== settings.data?.lastMapTab) save.mutate({ last_map_tab: next })
  }

  const all = places.data ?? []
  const shown = placesForTab(all, tab, showWish)
  const selected = shown.find((p) => p.cafe.id === selectedId) ?? null
  const counts = visitedCounts(all)
  const t = TITLES[theme]

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>{t.kicker(counts.KR, counts.JP)}</p>
          <h1 className={styles.title}>{t.title}</h1>
        </div>
        <button
          type="button"
          className={styles.wish}
          aria-pressed={showWish}
          onClick={() => setShowWish((v) => !v)}
        >
          <span className={styles.wishMark} aria-hidden="true" />가 보고 싶은 곳
        </button>
      </header>

      {/* 마지막 탭을 불러온 뒤에 지도를 그립니다 (다른 지도를 한 번 더 불러오지 않게) */}
      {settings.isPending && !isMapTab(fromUrl) ? (
        <p role="status">지도를 준비하는 중…</p>
      ) : (
        <>
          <CountryTabs
            value={tab}
            onChange={(next) => {
              changeTab(next)
              setSelectedId(null)
            }}
            panelId={panelId}
            total={counts.KR + counts.JP}
          />
          <div className={styles.mapArea}>
            <CoffeeMap
              tab={tab}
              panelId={panelId}
              places={shown}
              selectedId={selected?.cafe.id ?? null}
              onSelect={setSelectedId}
            />
          </div>
        </>
      )}

      {places.isError && (
        <p className={ui.alert} role="alert">
          매장을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
        </p>
      )}
      <div aria-live="polite">
        {selected ? (
          <PlaceCard place={selected} />
        ) : (
          places.data &&
          (all.length === 0 ? (
            <p className={styles.hint}>
              아직 지도에 표시할 매장이 없어요. <Link to="/new">첫 한 잔을 기록</Link>하거나{' '}
              <Link to="/wishlist">가 보고 싶은 카페</Link>를 담아 보세요.
            </p>
          ) : (
            <p className={styles.hint}>핀을 누르면 매장 정보가 여기에 보여요.</p>
          ))
        )}
      </div>
    </div>
  )
}

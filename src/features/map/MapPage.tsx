import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useSearchParams } from 'react-router'
import { CountryTabs } from '../../components/CountryTabs/CountryTabs'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { useAuth } from '../auth/AuthContext'
import { isMapTab, type MapTab, useSaveSettings, useSettings } from '../settings/api'
import { useHereCountryAtOpen } from '../settings/hereCountry'
import { useMapPlaces } from './api'
import { CoffeeMap } from './CoffeeMap'
import { revealBelowMap } from './motion'
import { fitsTab, type LatLng } from './nearby'
import { NearbyList } from './NearbyList'
import { PlaceCard } from './PlaceCard'
import { initialTab, journeyPath, placesForTab, visitedCounts } from './places'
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
  const { here: hereCountry, locating: findingCountry } = useHereCountryAtOpen()
  const save = useSaveSettings(user?.id)
  const [params, setParams] = useSearchParams()
  const fromUrl = params.get('tab')
  /**
   * 앱이 대신 전체 탭을 보여 주는 중 (내 주변). 주소와 마지막 탭은 바꾸지 않습니다:
   * 위치는 늦게 올 수 있어, 그때 주소를 바꾸면 그 사이 옮겨 간 화면의 주소가 바뀝니다
   */
  const [autoAll, setAutoAll] = useState(false)
  const tab: MapTab = autoAll
    ? 'all'
    : isMapTab(fromUrl)
      ? fromUrl
      : initialTab(
          settings.data?.lastMapTab ?? null,
          settings.data?.defaultCountry ?? 'KR',
          hereCountry,
        )
  const [showWish, setShowWish] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // 여정선: 브루 랩은 시안대로 꺼 둔 채 시작하고, 원하면 켭니다 (DESIGN.md 6.6)
  const [journeyPicked, setJourneyPicked] = useState<boolean | null>(null)
  const showJourney = journeyPicked ?? theme !== 'lab'
  const [here, setHere] = useState<LatLng | null>(null)
  const [locating, setLocating] = useState(false)
  const [locateError, setLocateError] = useState<string | null>(null)
  /** 위치 요청 번호: 기다리는 사이 탭을 바꾸거나 화면을 떠나면 늦게 온 답을 버립니다 */
  const locateId = useRef(0)
  const nearButton = useRef<HTMLButtonElement>(null)
  useEffect(
    () => () => {
      locateId.current += 1
    },
    [],
  )
  const places = useMapPlaces()

  function changeTab(next: MapTab) {
    setAutoAll(false)
    setParams({ tab: next }, { replace: true })
    if (next !== settings.data?.lastMapTab) save.mutate({ last_map_tab: next })
  }

  const all = places.data ?? []

  /** 다른 탭의 매장도 고를 수 있게, 지금 탭에 없으면 전체 탭으로 옮깁니다 */
  function showPlace(cafeId: string) {
    if (!placesForTab(all, tab, true).some((p) => p.cafe.id === cafeId)) setAutoAll(true)
    setShowWish(true)
    setSelectedId(cafeId)
  }

  /** 내 주변 기록 (M-09). 위치는 이 화면에서 거리를 재는 데만 씁니다 */
  function findNearby() {
    setLocateError(null)
    if (!navigator.geolocation) return setLocateError('이 브라우저에서는 현재 위치를 알 수 없어요.')
    setLocating(true)
    const id = ++locateId.current
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== locateId.current) return
        const next = { lat: coords.latitude, lng: coords.longitude }
        setLocating(false)
        setSelectedId(null)
        setShowWish(true)
        setHere(next)
        // 일본에서 한국 탭을 보는 중 등, 지금 탭의 지도로 볼 수 없으면 전체 탭에서 보여 줍니다
        if (!fitsTab(all, placesForTab(all, tab, true), next)) setAutoAll(true)
      },
      (e) => {
        if (id !== locateId.current) return
        setLocating(false)
        setLocateError(
          e.code === e.PERMISSION_DENIED
            ? '위치 사용이 꺼져 있어요. 브라우저 설정에서 이 사이트의 위치를 허용해 주세요.'
            : '현재 위치를 찾지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
        )
      },
      { timeout: 10_000, maximumAge: 60_000 },
    )
  }

  const shown = placesForTab(all, tab, showWish)
  const selected = shown.find((p) => p.cafe.id === selectedId) ?? null
  const cardRef = useRef<HTMLDivElement>(null)
  /** 지도가 화면을 채우므로, 핀을 누르면 아래 매장 카드가 보이는 데까지만 내립니다 */
  function pickPin(cafeId: string) {
    // 카드가 그려진 뒤에 위치를 재도록 바로 반영합니다
    flushSync(() => setSelectedId(cafeId))
    if (cardRef.current) revealBelowMap(cardRef.current)
  }
  const counts = visitedCounts(all)
  const t = TITLES[theme]

  return (
    <div className={styles.page}>
      <div className={styles.screen}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>{t.kicker(counts.KR, counts.JP)}</p>
            <h1 className={styles.title}>{t.title}</h1>
          </div>
          <div className={styles.tools}>
            <button
              type="button"
              className={styles.wish}
              aria-pressed={showWish}
              onClick={() => setShowWish((v) => !v)}
            >
              <span className={styles.wishMark} aria-hidden="true" />가 보고 싶은 곳
            </button>
            <button
              type="button"
              className={styles.wish}
              aria-pressed={showJourney}
              onClick={() => setJourneyPicked(!showJourney)}
            >
              <span className={styles.journeyMark} aria-hidden="true" />
              여정선
            </button>
            <button
              type="button"
              className={styles.wish}
              disabled={locating || !places.data}
              ref={nearButton}
              onClick={findNearby}
            >
              <Icon name="pin" size={16} />
              {locating ? '찾는 중…' : '내 주변'}
            </button>
            <Link className={styles.wish} to="/collections">
              지역 컬렉션
            </Link>
          </div>
        </header>
        {locateError && (
          <p className={ui.alert} role="alert">
            {locateError}
          </p>
        )}
        {places.isError && (
          <p className={ui.alert} role="alert">
            매장을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
          </p>
        )}

        {/* 마지막 탭과 지금 있는 나라를 안 뒤에 지도를 그립니다 (다른 지도를 한 번 더 불러오지 않게) */}
        {(settings.isPending || findingCountry) && !isMapTab(fromUrl) ? (
          <p role="status">지도를 준비하는 중…</p>
        ) : (
          <>
            <CountryTabs
              value={tab}
              onChange={(next) => {
                changeTab(next)
                setSelectedId(null)
                setHere(null)
                locateId.current += 1
                setLocating(false)
                setLocateError(null)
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
                onSelect={pickPin}
                journey={showJourney ? journeyPath(shown) : []}
                here={here}
              />
            </div>
          </>
        )}

        {all.some((p) => !p.wish) && (
          <p className={styles.key}>
            핀이 클수록 자주 간 곳, {theme === 'kissaten' ? '밝을수록' : '진할수록'} 평균 점수가
            높은 곳이에요.
          </p>
        )}
        {places.data &&
          (all.length === 0 ? (
            <p className={styles.hint}>
              아직 지도에 표시할 매장이 없어요. <Link to="/new">첫 한 잔을 기록</Link>하거나{' '}
              <Link to="/wishlist">가 보고 싶은 카페</Link>를 담아 보세요.
            </p>
          ) : (
            <p className={styles.hint}>핀을 누르면 매장 정보가 여기에 보여요.</p>
          ))}
      </div>
      {here && (
        <NearbyList
          places={all}
          here={here}
          selectedId={selected?.cafe.id ?? null}
          onSelect={showPlace}
          onClose={() => {
            setHere(null)
            nearButton.current?.focus()
          }}
        />
      )}
      <div ref={cardRef} aria-live="polite" className={styles.selected}>
        {selected && <PlaceCard place={selected} />}
      </div>
    </div>
  )
}

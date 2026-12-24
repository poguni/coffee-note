import { MarkerClusterer, SuperClusterAlgorithm } from '@googlemaps/markerclusterer'
import { useEffect, useRef, useState } from 'react'
import { GOOGLE_MAPS_KEY, googleMapId, loadGoogleMaps } from '../../lib/maps/google'
import { useTheme } from '../../theme/ThemeContext'
import type { MapTab } from '../settings/api'
import { journeyColor } from './journey'
import { MapStatus, type MapViewProps } from './MapStatus'
import { reducedMotion } from './motion'
import { PinLayer } from './PinLayer'
import styles from './CoffeeMap.module.css'

/** 매장이 없을 때 보여 줄 곳: 일본 탭은 일본 가운데, 전체 탭은 한국과 일본 사이 */
const EMPTY_VIEW: Record<
  Exclude<MapTab, 'kr'>,
  { center: google.maps.LatLngLiteral; zoom: number }
> = {
  jp: { center: { lat: 36.2, lng: 138.25 }, zoom: 5 },
  all: { center: { lat: 35.5, lng: 132 }, zoom: 5 },
}

/** 묶음 핀: 가까운 매장 여러 곳을 숫자 하나로 (누르면 그 범위로 확대) */
function clusterContent(count: number): HTMLElement {
  const el = document.createElement('div')
  el.className = styles.cluster
  el.textContent = String(count)
  return el
}

/**
 * 일본·전체 탭: 구글 지도 (테마별 Map ID로 바탕색만 맞춤, DESIGN.md 6.6).
 * 핀은 고급 마커의 내용으로 테마 핀을 넣고, 가까운 핀은 묶어서 보여 줍니다.
 * Map ID는 지도를 만든 뒤 바꿀 수 없으므로, 테마가 바뀌면 부모가 key로 새로 만듭니다.
 */
export function GoogleMapView({
  places,
  selectedId,
  onSelect,
  label,
  showLabels,
  embedded = false,
  journey = [],
  here = null,
  tab,
}: MapViewProps & { tab: Exclude<MapTab, 'kr'> }) {
  const { theme } = useTheme()
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const clusterer = useRef<MarkerClusterer | null>(null)
  const markers = useRef(
    new Map<string, { marker: google.maps.marker.AdvancedMarkerElement; el: HTMLElement }>(),
  )
  const libs = useRef<Awaited<ReturnType<typeof loadGoogleMaps>> | null>(null)
  const [slots, setSlots] = useState(new Map<string, HTMLElement>())
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    GOOGLE_MAPS_KEY ? 'loading' : 'failed',
  )

  useEffect(() => {
    if (!GOOGLE_MAPS_KEY || !box.current) return
    let cancelled = false
    const el = box.current
    const current = markers.current
    loadGoogleMaps(GOOGLE_MAPS_KEY)
      .then((loaded) => {
        if (cancelled) return
        libs.current = loaded
        const map = new loaded.maps.Map(el, {
          mapId: googleMapId(theme),
          ...EMPTY_VIEW[tab],
          clickableIcons: false,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
          gestureHandling: embedded ? 'cooperative' : 'greedy',
        })
        mapRef.current = map
        clusterer.current = new MarkerClusterer({
          map,
          algorithm: new SuperClusterAlgorithm({ radius: 56, maxZoom: 13 }),
          renderer: {
            render: ({ count, position }) =>
              new loaded.marker.AdvancedMarkerElement({
                position,
                content: clusterContent(count),
                title: `매장 ${count}곳 묶음. 누르면 확대해요`,
                zIndex: 1000 + count,
              }),
          },
        })
        setStatus('ready')
      })
      .catch(() => !cancelled && setStatus('failed'))
    return () => {
      cancelled = true
      clusterer.current?.setMap(null)
      clusterer.current = null
      current.forEach((m) => (m.marker.map = null))
      current.clear()
    }
    // 지도는 처음 한 번만 만듭니다 (테마가 바뀌면 부모가 새로 만듦)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 매장이 바뀌면 마커를 맞추고, 모든 매장이 보이게 지도 범위를 정합니다
  // 매장이나 좌표가 바뀌면(좌표 30일 갱신, 매장 고치기) 다시 맞춥니다
  const ids = places.map((p) => `${p.cafe.id}:${p.cafe.lat},${p.cafe.lng}`).join('|')
  useEffect(() => {
    const map = mapRef.current
    const loaded = libs.current
    const group = clusterer.current
    if (status !== 'ready' || !map || !loaded || !group) return
    const keep = new Set(places.map((p) => p.cafe.id))
    const gone = [...markers.current].filter(([id]) => !keep.has(id))
    group.removeMarkers(
      gone.map(([, m]) => m.marker),
      true,
    )
    gone.forEach(([id]) => markers.current.delete(id))
    const next = new Map<string, HTMLElement>()
    const added: google.maps.marker.AdvancedMarkerElement[] = []
    for (const p of places) {
      const position = { lat: p.cafe.lat, lng: p.cafe.lng }
      let entry = markers.current.get(p.cafe.id)
      if (entry) {
        entry.marker.position = position
      } else {
        const el = document.createElement('div')
        // 고급 마커는 아래 가운데를 좌표에 맞추므로, 반만큼 내려 핀 한가운데를 좌표에 둡니다
        el.className = styles.googleSlot
        entry = { marker: new loaded.marker.AdvancedMarkerElement({ position, content: el }), el }
        markers.current.set(p.cafe.id, entry)
        added.push(entry.marker)
      }
      next.set(p.cafe.id, entry.el)
    }
    group.addMarkers(added, true)
    group.render()
    setSlots(next)

    // 현재 위치를 보는 중에는 매장이 바뀌어도(핀 켜고 끄기, 탭 이동) 그 자리를 지킵니다
    if (here) return
    if (places.length === 0) {
      map.setCenter(EMPTY_VIEW[tab].center)
      map.setZoom(EMPTY_VIEW[tab].zoom)
    } else if (places.length === 1) {
      map.setCenter({ lat: places[0].cafe.lat, lng: places[0].cafe.lng })
      map.setZoom(15)
    } else {
      const bounds = new google.maps.LatLngBounds()
      places.forEach((p) => bounds.extend({ lat: p.cafe.lat, lng: p.cafe.lng }))
      map.fitBounds(bounds, 60)
    }
    // 매장·좌표나 탭이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, ids, tab])

  // 커피 여정선: 방문 순서대로 잇는 점선 (구글 지도는 선을 숨기고 짧은 선 기호를 되풀이해 점선을 그림)
  const route = journey.map((p) => `${p.lat},${p.lng}`).join('|')
  useEffect(() => {
    const map = mapRef.current
    const loaded = libs.current
    if (status !== 'ready' || !map || !loaded || journey.length === 0) return
    const dash = {
      path: 'M 0,-1 0,1',
      strokeColor: journeyColor(),
      strokeOpacity: 0.85,
      strokeWeight: 3,
      scale: 3,
    }
    const line = new loaded.maps.Polyline({
      map,
      path: journey,
      clickable: false,
      strokeOpacity: 0,
      icons: [{ icon: dash, offset: '0', repeat: '14px' }],
    })
    return () => line.setMap(null)
    // 지나는 좌표가 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, route])

  // 현재 위치: 점을 찍고 그 동네로 옮깁니다
  useEffect(() => {
    const map = mapRef.current
    const loaded = libs.current
    if (status !== 'ready' || !map || !loaded || !here) return
    const el = document.createElement('div')
    el.className = `${styles.here} ${styles.googleSlot}`
    const marker = new loaded.marker.AdvancedMarkerElement({
      map,
      position: here,
      content: el,
      title: '현재 위치',
    })
    map.setCenter(here)
    map.setZoom(14)
    return () => {
      marker.map = null
    }
  }, [status, here])

  // 고른 매장으로 지도를 옮깁니다
  useEffect(() => {
    const p = places.find((x) => x.cafe.id === selectedId)
    if (status !== 'ready' || !p) return
    const to = { lat: p.cafe.lat, lng: p.cafe.lng }
    // 움직임 줄이기를 켰으면 미끄러지지 않고 바로 옮깁니다
    if (reducedMotion()) mapRef.current?.setCenter(to)
    else mapRef.current?.panTo(to)
    // 고른 매장이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, selectedId])

  return (
    <div className={styles.frame}>
      <div ref={box} className={styles.map} role="region" aria-label={label} />
      <MapStatus status={status} />
      <PinLayer
        places={places}
        slots={slots}
        selectedId={selectedId}
        showLabels={showLabels}
        onSelect={onSelect}
      />
    </div>
  )
}

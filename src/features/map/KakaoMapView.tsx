import { useEffect, useRef, useState } from 'react'
import { KAKAO_JS_KEY, loadKakaoSdk } from '../../lib/maps/kakao'
import { journeyColor } from './journey'
import { MapStatus, type MapViewProps } from './MapStatus'
import { reducedMotion } from './motion'
import { PinLayer } from './PinLayer'
import styles from './CoffeeMap.module.css'

/** 매장이 없을 때 보여 줄 한국 가운데 */
const KOREA = { lat: 36.3, lng: 127.8, level: 13 }

/** 한국 탭: 카카오맵 위에 커스텀 오버레이로 테마 핀을 그립니다 (DESIGN.md 6.6) */
export function KakaoMapView({
  places,
  selectedId,
  onSelect,
  label,
  showLabels,
  journey = [],
  here = null,
}: MapViewProps) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<kakao.maps.Map | null>(null)
  const overlays = useRef(new Map<string, { overlay: kakao.maps.CustomOverlay; el: HTMLElement }>())
  const [slots, setSlots] = useState(new Map<string, HTMLElement>())
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    KAKAO_JS_KEY ? 'loading' : 'failed',
  )

  useEffect(() => {
    if (!KAKAO_JS_KEY || !box.current) return
    let cancelled = false
    const el = box.current
    let observer: ResizeObserver | null = null
    loadKakaoSdk(KAKAO_JS_KEY)
      .then((k) => {
        if (cancelled) return
        mapRef.current = new k.maps.Map(el, {
          center: new k.maps.LatLng(KOREA.lat, KOREA.lng),
          level: KOREA.level,
          keyboardShortcuts: true,
        })
        // 화면 크기가 바뀌면 지도 크기를 다시 맞춥니다
        observer = new ResizeObserver(() => mapRef.current?.relayout())
        observer.observe(el)
        setStatus('ready')
      })
      .catch(() => !cancelled && setStatus('failed'))
    const current = overlays.current
    return () => {
      cancelled = true
      observer?.disconnect()
      current.forEach((o) => o.overlay.setMap(null))
      current.clear()
    }
  }, [])

  // 매장이 바뀌면 오버레이를 맞추고, 모든 매장이 보이게 지도 범위를 정합니다
  // 매장이나 좌표가 바뀌면(좌표 30일 갱신, 매장 고치기) 다시 맞춥니다
  const ids = places.map((p) => `${p.cafe.id}:${p.cafe.lat},${p.cafe.lng}`).join('|')
  useEffect(() => {
    const map = mapRef.current
    const k = window.kakao
    if (status !== 'ready' || !map || !k) return
    const next = new Map<string, HTMLElement>()
    const keep = new Set(places.map((p) => p.cafe.id))
    overlays.current.forEach((o, id) => {
      if (!keep.has(id)) {
        o.overlay.setMap(null)
        overlays.current.delete(id)
      }
    })
    for (const p of places) {
      const position = new k.maps.LatLng(p.cafe.lat, p.cafe.lng)
      let entry = overlays.current.get(p.cafe.id)
      if (entry) {
        entry.overlay.setPosition(position)
      } else {
        const el = document.createElement('div')
        const overlay = new k.maps.CustomOverlay({
          content: el,
          position,
          map,
          clickable: true,
          xAnchor: 0.5,
          yAnchor: 0.5,
        })
        entry = { overlay, el }
        overlays.current.set(p.cafe.id, entry)
      }
      next.set(p.cafe.id, entry.el)
    }
    setSlots(next)
    // 현재 위치를 보는 중에는 매장이 바뀌어도 그 자리를 지킵니다
    if (here) return
    if (places.length === 1) {
      map.setCenter(new k.maps.LatLng(places[0].cafe.lat, places[0].cafe.lng))
      map.setLevel(5)
    } else if (places.length > 1) {
      const bounds = new k.maps.LatLngBounds()
      places.forEach((p) => bounds.extend(new k.maps.LatLng(p.cafe.lat, p.cafe.lng)))
      map.setBounds(bounds, 60, 60, 60, 60)
    }
    // 매장·좌표가 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, ids])

  // 커피 여정선: 방문 순서대로 잇는 점선
  const route = journey.map((p) => `${p.lat},${p.lng}`).join('|')
  useEffect(() => {
    const map = mapRef.current
    const k = window.kakao
    if (status !== 'ready' || !map || !k || journey.length === 0) return
    const line = new k.maps.Polyline({
      path: journey.map((p) => new k.maps.LatLng(p.lat, p.lng)),
      strokeWeight: 3,
      strokeColor: journeyColor(),
      strokeOpacity: 0.85,
      strokeStyle: 'shortdash',
    })
    line.setMap(map)
    return () => line.setMap(null)
    // 지나는 좌표가 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, route])

  // 현재 위치: 점을 찍고 그 동네로 옮깁니다
  useEffect(() => {
    const map = mapRef.current
    const k = window.kakao
    if (status !== 'ready' || !map || !k || !here) return
    const position = new k.maps.LatLng(here.lat, here.lng)
    const el = document.createElement('div')
    el.className = styles.here
    el.title = '현재 위치'
    const overlay = new k.maps.CustomOverlay({
      content: el,
      position,
      map,
      xAnchor: 0.5,
      yAnchor: 0.5,
    })
    map.setLevel(6)
    map.setCenter(position)
    return () => overlay.setMap(null)
  }, [status, here])

  // 고른 매장으로 지도를 옮깁니다
  useEffect(() => {
    const p = places.find((x) => x.cafe.id === selectedId)
    if (status !== 'ready' || !p || !window.kakao) return
    const to = new window.kakao.maps.LatLng(p.cafe.lat, p.cafe.lng)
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

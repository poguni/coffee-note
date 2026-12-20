import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { KAKAO_JS_KEY, loadKakaoSdk } from '../../lib/maps/kakao'
import { cafeAddress, reverseGeocode, type ReverseAddress } from '../../lib/places'
import styles from './PinPicker.module.css'
import type { CafeChoice } from './types'

/** 처음 보여 줄 곳: 서울시청 */
const START = { lat: 37.5666, lng: 126.9784 }
const REVERSE_DELAY_MS = 600

/**
 * 지도에서 직접 위치 지정 (PRD M-03).
 * 지도 가운데의 핀에 매장 위치를 맞춥니다. 끌거나 방향키로 지도를 옮기면 되므로 키보드로도 쓸 수 있습니다.
 * 멈출 때마다 좌표로 주소를 찾아 보여 주고(도시·동네 저장용), 이름은 직접 적습니다.
 */
export function PinPicker({
  onPick,
  onBack,
}: {
  onPick: (choice: CafeChoice) => void
  onBack: () => void
}) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<kakao.maps.Map | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    KAKAO_JS_KEY ? 'loading' : 'failed',
  )
  const [center, setCenter] = useState(START)
  /** 찾은 주소와, 그 주소를 찾은 좌표. 지금 가운데와 같을 때만 보여 주고 저장에 씁니다 */
  const [found, setFound] = useState<{
    lat: number
    lng: number
    result: ReverseAddress | null
  } | null>(null)
  const result = found && found.lat === center.lat && found.lng === center.lng ? found.result : null
  const address = result
    ? cafeAddress({
        road_address: result.roadAddress,
        building_name: result.buildingName,
        address: result.address,
      })
    : null
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!KAKAO_JS_KEY || !box.current) return
    let cancelled = false
    loadKakaoSdk(KAKAO_JS_KEY)
      .then((k) => {
        if (cancelled || !box.current) return
        const map = new k.maps.Map(box.current, {
          center: new k.maps.LatLng(START.lat, START.lng),
          level: 4,
          keyboardShortcuts: true,
        })
        mapRef.current = map
        k.maps.event.addListener(map, 'idle', () => {
          const c = map.getCenter()
          setCenter({ lat: c.getLat(), lng: c.getLng() })
        })
        setStatus('ready')
      })
      .catch(() => !cancelled && setStatus('failed'))
    return () => {
      cancelled = true
    }
  }, [])

  // 지도가 멈추면 잠시 뒤 주소를 찾습니다
  useEffect(() => {
    if (status !== 'ready') return
    let stale = false
    const { lat, lng } = center
    const t = setTimeout(() => {
      reverseGeocode(lat, lng)
        .then((a) => !stale && setFound({ lat, lng, result: a }))
        .catch(() => !stale && setFound({ lat, lng, result: null }))
    }, REVERSE_DELAY_MS)
    // 지도를 다시 옮기면 늦게 온 응답은 버립니다
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [center, status])

  function moveToMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        const map = mapRef.current
        if (map && window.kakao)
          map.setCenter(new window.kakao.maps.LatLng(pos.coords.latitude, pos.coords.longitude))
      },
      () => setError('현재 위치를 알 수 없어요. 지도를 옮겨 맞춰 주세요.'),
    )
  }

  function confirm() {
    if (!name.trim()) {
      setError('매장 이름을 적어 주세요.')
      document.getElementById(`${id}-name`)?.focus()
      return
    }
    onPick({
      kind: 'manual',
      name: name.trim(),
      lat: center.lat,
      lng: center.lng,
      address: result?.address ?? result?.roadAddress ?? null,
      roadAddress: result?.roadAddress ?? null,
      buildingName: result?.buildingName ?? null,
    })
  }

  if (status === 'failed') {
    return (
      <div className={styles.wrap}>
        <p className={ui.alert} role="alert">
          지도를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 열어 주세요.
        </p>
        <button type="button" className={ui.btnSecondary} onClick={onBack}>
          검색으로 돌아가기
        </button>
      </div>
    )
  }

  return (
    <div className={styles.wrap}>
      <p className={styles.help}>
        지도를 끌거나 방향키로 옮겨 가운데 핀을 매장 위치에 맞춰 주세요.
      </p>
      <div className={styles.mapArea}>
        <div
          ref={box}
          className={styles.map}
          tabIndex={0}
          role="application"
          aria-label="위치 지정 지도. 방향키로 옮길 수 있어요"
        />
        <span className={styles.pin} aria-hidden="true">
          <Icon name="pin" size={36} strokeWidth={2} />
        </span>
        {status === 'loading' && (
          <p className={styles.loading} role="status">
            지도를 불러오는 중…
          </p>
        )}
      </div>
      <p className={styles.address} aria-live="polite">
        {address ?? '주소를 찾는 중이거나 주소가 없는 곳이에요'}
      </p>
      <button type="button" className={styles.locate} onClick={moveToMyLocation}>
        현재 위치로 옮기기
      </button>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-name`}>
          매장 이름
        </label>
        <input
          id={`${id}-name`}
          className={ui.input}
          value={name}
          maxLength={100}
          aria-invalid={Boolean(error && !name.trim()) || undefined}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      {error && (
        <p className={ui.alert} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" className={ui.btnSecondary} onClick={onBack}>
          검색으로
        </button>
        <button
          type="button"
          className={ui.btnPrimary}
          onClick={confirm}
          disabled={status !== 'ready'}
        >
          이 위치로 정하기
        </button>
      </div>
    </div>
  )
}

import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { GOOGLE_MAPS_KEY, googleMapId, loadGoogleMaps } from '../../lib/maps/google'
import { KAKAO_JS_KEY, loadKakaoSdk } from '../../lib/maps/kakao'
import { cafeAddress, reverseGeocode, type ReverseAddress } from '../../lib/places'
import { useTheme } from '../../theme/ThemeContext'
import type { Country } from '../settings/api'
import styles from './PinPicker.module.css'
import type { CafeChoice } from './types'

/** 처음 보여 줄 곳: 한국은 서울시청, 일본은 도쿄역 */
const START: Record<Country, { lat: number; lng: number }> = {
  KR: { lat: 37.5666, lng: 126.9784 },
  JP: { lat: 35.6812, lng: 139.7671 },
}
const REVERSE_DELAY_MS = 600

/**
 * 지도에서 직접 위치 지정 (PRD M-03).
 * 지도 가운데의 핀에 매장 위치를 맞춥니다. 끌거나 방향키로 지도를 옮기면 되므로 키보드로도 쓸 수 있습니다.
 * - 한국: 카카오맵. 멈출 때마다 좌표로 주소를 찾아 보여 주고(도시·동네 저장용), 이름은 직접 적습니다.
 * - 일본: 구글 지도. 구글 장소 데이터(주소·이름)는 쓰지 않고, 이름·별칭·동네를 직접 적습니다 (구현 계획 M3-0).
 */
export function PinPicker({
  country,
  onPick,
  onBack,
}: {
  country: Country
  onPick: (choice: CafeChoice) => void
  onBack: () => void
}) {
  const id = useId()
  const { theme } = useTheme()
  const japan = country === 'JP'
  const box = useRef<HTMLDivElement>(null)
  /** 지도를 이 좌표로 옮기기 (현재 위치로 옮기기) */
  const moveRef = useRef<((lat: number, lng: number) => void) | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    (japan ? GOOGLE_MAPS_KEY : KAKAO_JS_KEY) ? 'loading' : 'failed',
  )
  const [center, setCenter] = useState(START[country])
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
  const [alias, setAlias] = useState('')
  const [district, setDistrict] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    let cancelled = false
    const start = START[country]
    const ready = () => !cancelled && setStatus('ready')
    const failed = () => !cancelled && setStatus('failed')
    if (country === 'JP') {
      if (!GOOGLE_MAPS_KEY) return
      loadGoogleMaps(GOOGLE_MAPS_KEY)
        .then(({ maps }) => {
          if (cancelled) return
          const map = new maps.Map(el, {
            mapId: googleMapId(theme),
            center: start,
            zoom: 15,
            // 지도 위 장소를 눌러도 구글 장소 정보가 뜨지 않게 합니다
            clickableIcons: false,
            streetViewControl: false,
            mapTypeControl: false,
            fullscreenControl: false,
            gestureHandling: 'greedy',
          })
          moveRef.current = (lat, lng) => map.setCenter({ lat, lng })
          map.addListener('idle', () => {
            if (cancelled) return
            const c = map.getCenter()
            if (c) setCenter({ lat: c.lat(), lng: c.lng() })
          })
          ready()
        })
        .catch(failed)
    } else {
      if (!KAKAO_JS_KEY) return
      loadKakaoSdk(KAKAO_JS_KEY)
        .then((k) => {
          if (cancelled) return
          const map = new k.maps.Map(el, {
            center: new k.maps.LatLng(start.lat, start.lng),
            level: 4,
            keyboardShortcuts: true,
          })
          moveRef.current = (lat, lng) => map.setCenter(new k.maps.LatLng(lat, lng))
          k.maps.event.addListener(map, 'idle', () => {
            if (cancelled) return
            const c = map.getCenter()
            setCenter({ lat: c.getLat(), lng: c.getLng() })
          })
          ready()
        })
        .catch(failed)
    }
    return () => {
      cancelled = true
      moveRef.current = null
    }
    // 지도는 처음 한 번만 만듭니다 (나라가 바뀌면 부모가 key로 새로 엶)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 지도가 멈추면 잠시 뒤 주소를 찾습니다 (한국만. 일본은 구글 주소를 쓰지 않음)
  useEffect(() => {
    if (status !== 'ready' || japan) return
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
  }, [center, status, japan])

  function moveToMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => moveRef.current?.(pos.coords.latitude, pos.coords.longitude),
      () => setError('현재 위치를 알 수 없어요. 지도를 옮겨 맞춰 주세요.'),
    )
  }

  function confirm() {
    if (!name.trim()) {
      setError('매장 이름을 적어 주세요.')
      document.getElementById(`${id}-name`)?.focus()
      return
    }
    onPick(
      japan
        ? {
            kind: 'manual',
            country: 'JP',
            name: name.trim(),
            lat: center.lat,
            lng: center.lng,
            alias: alias.trim() || null,
            district: district.trim() || null,
          }
        : {
            kind: 'manual',
            country: 'KR',
            name: name.trim(),
            lat: center.lat,
            lng: center.lng,
            address: result?.address ?? result?.roadAddress ?? null,
            roadAddress: result?.roadAddress ?? null,
            buildingName: result?.buildingName ?? null,
          },
    )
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
        {japan ? (
          // 구글 지도는 지도 안에 키보드로 옮길 수 있는 영역(이름 붙은 지도)을 스스로 만듭니다
          <div ref={box} className={styles.map} />
        ) : (
          <div
            ref={box}
            className={styles.map}
            tabIndex={0}
            role="application"
            aria-label="위치 지정 지도. 방향키로 옮길 수 있어요"
          />
        )}
        <span className={styles.pin} aria-hidden="true">
          <Icon name="pin" size={36} strokeWidth={2} />
        </span>
        {status === 'loading' && (
          <p className={styles.loading} role="status">
            지도를 불러오는 중…
          </p>
        )}
      </div>
      {!japan && (
        <p className={styles.address} aria-live="polite">
          {address ?? '주소를 찾는 중이거나 주소가 없는 곳이에요'}
        </p>
      )}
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
      {japan && (
        <>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`${id}-alias`}>
              한국어 별칭 (선택)
            </label>
            <input
              id={`${id}-alias`}
              className={ui.input}
              value={alias}
              maxLength={100}
              onChange={(e) => setAlias(e.target.value)}
            />
          </div>
          <div className={ui.field}>
            <label className={ui.label} htmlFor={`${id}-district`}>
              동네 (선택)
            </label>
            <input
              id={`${id}-district`}
              className={ui.input}
              value={district}
              maxLength={50}
              placeholder="예: 기온, 四条河原町"
              onChange={(e) => setDistrict(e.target.value)}
            />
          </div>
        </>
      )}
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

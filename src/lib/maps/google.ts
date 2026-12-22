import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import type { Theme } from '../../theme/themes'

/**
 * 구글 지도 JavaScript API 불러오기 (구현 계획 3-4).
 * 일본·전체 탭을 처음 열 때만 불러옵니다. 키는 리퍼러 제한을 건 브라우저 키입니다 (docs/guide/google-maps-setup.md).
 */
export const GOOGLE_MAPS_KEY: string | null = import.meta.env.VITE_GOOGLE_MAPS_KEY || null

/**
 * 테마별 지도 스타일(Map ID). 바탕색만 테마에 맞춥니다 (DESIGN.md 6.6).
 * 핀(고급 마커)은 Map ID가 있어야 그려지므로, 값이 없으면 구글의 시험용 ID를 씁니다.
 */
const MAP_IDS: Record<Theme, string | undefined> = {
  roastery: import.meta.env.VITE_GOOGLE_MAP_ID_ROASTERY,
  lab: import.meta.env.VITE_GOOGLE_MAP_ID_LAB,
  kissaten: import.meta.env.VITE_GOOGLE_MAP_ID_KISSATEN,
}
export function googleMapId(theme: Theme): string {
  return MAP_IDS[theme] || 'DEMO_MAP_ID'
}

let configured = false
let libs: Promise<{ maps: google.maps.MapsLibrary; marker: google.maps.MarkerLibrary }> | null =
  null

export function loadGoogleMaps(key: string) {
  if (!configured) {
    setOptions({ key, v: 'weekly', language: 'ko', region: 'KR' })
    configured = true
  }
  libs ??= Promise.all([importLibrary('maps'), importLibrary('marker')])
    .then(([maps, marker]) => ({ maps, marker }))
    .catch((e: unknown) => {
      libs = null
      throw e
    })
  return libs
}

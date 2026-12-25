import type { Country } from '../settings/api'
import { distanceKm, type LatLng } from '../map/nearby'
import type { PlaceResult } from '../../lib/places'
import type { Cafe, PhotoDraft } from './types'

/** 사진 위치로 매장 추천 (PRD P-05) */

/** 이 거리 안의 매장만 추천합니다 (서버 함수의 NEARBY_RADIUS_M과 같음) */
const NEARBY_KM = 0.3
const LIMIT = 10

/** 방금 고른 사진 가운데 한국·일본에서 찍은 첫 사진의 자리 */
export function photoSpot(photos: PhotoDraft[]): LatLng | null {
  for (const { prepared } of photos) {
    const { lat, lng } = prepared?.exif ?? {}
    if (lat != null && lng != null && countryAt({ lat, lng })) return { lat, lng }
  }
  return null
}

/**
 * 어느 나라 장소 검색에 물을지. 국경이 아니라 대강의 구분입니다
 * (쓰시마·후쿠오카는 일본, 부산·거제·울릉도는 한국. 북위 38.7도 위의 일본은 모두 동경 139도 동쪽). 두 나라 밖이면 null
 */
export function countryAt({ lat, lng }: LatLng): Country | null {
  const korea =
    lat >= 33 &&
    lat <= 38.7 &&
    lng >= 124 &&
    (lng <= 128.4 || (lat >= 34.5 && lng <= 129) || (lat >= 34.9 && lng <= 132))
  if (korea) return 'KR'
  const japan = lat >= 20 && lat <= 46 && lng >= 122.9 && lng <= 154 && (lat <= 38.7 || lng >= 139)
  return japan ? 'JP' : null
}

export type NearSuggestion = { km: number } & (
  { kind: 'saved'; cafe: Cafe } | { kind: 'place'; place: PlaceResult }
)

/** 저장한 매장을 앞에, 그다음 검색된 매장을 가까운 순으로. 같은 매장은 한 번만 보여 줍니다 */
export function nearSuggestions(
  spot: LatLng,
  saved: Cafe[],
  found: PlaceResult[],
): NearSuggestion[] {
  const byDistance = (a: NearSuggestion, b: NearSuggestion) => a.km - b.km
  const isSame = (c: Cafe, p: PlaceResult) =>
    c.provider === p.provider && c.provider_place_id === p.placeId
  const mine = saved
    .flatMap((cafe): NearSuggestion[] =>
      cafe.lat === null || cafe.lng === null
        ? []
        : [{ kind: 'saved', cafe, km: distanceKm(spot, { lat: cafe.lat, lng: cafe.lng }) }],
    )
    // 거리가 경계에 걸려도 검색에 나온 매장이면 남깁니다
    .filter(
      (s) => s.km <= NEARBY_KM || (s.kind === 'saved' && found.some((p) => isSame(s.cafe, p))),
    )
    .sort(byDistance)
  const others = found
    .filter((p) => !saved.some((c) => c.lat !== null && isSame(c, p)))
    .map((place): NearSuggestion => ({ kind: 'place', place, km: distanceKm(spot, place) }))
    .sort(byDistance)
  return [...mine, ...others].slice(0, LIMIT)
}

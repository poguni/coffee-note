import type { MapPlace } from './places'

/** 내 주변 기록 (PRD M-09). 위치는 이 화면에서만 쓰고 저장하거나 보내지 않습니다 */

export interface LatLng {
  lat: number
  lng: number
}

/** 내 주변으로 보는 거리 */
export const NEARBY_KM = 5
const NEARBY_LIMIT = 10

/** 두 좌표 사이의 직선거리 (km) */
export function distanceKm(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, h)))
}

/** 350m / 1.2km / 24km */
export function formatDistance(km: number): string {
  const meters = Math.round((km * 1000) / 10) * 10
  if (meters < 1000) return `${meters}m`
  return km < 10 ? `${km.toFixed(1)}km` : `${Math.round(km).toLocaleString('ko-KR')}km`
}

/** 5km 안에 없을 때, 지금 지도에서 가장 가까운 매장과 함께 볼 만한 거리 */
const SAME_AREA_KM = 100

export interface NearPlace {
  place: MapPlace
  km: number
}

/** 가까운 순의 주변 매장(5km 안, 10곳까지)과, 거리와 상관없이 가장 가까운 매장 */
export function nearbyPlaces(
  places: MapPlace[],
  here: LatLng,
): { near: NearPlace[]; nearest: NearPlace | null } {
  const sorted = places
    .map((place) => ({ place, km: distanceKm(here, place.cafe) }))
    .sort((a, b) => a.km - b.km)
  return {
    near: sorted.filter((p) => p.km <= NEARBY_KM).slice(0, NEARBY_LIMIT),
    nearest: sorted[0] ?? null,
  }
}

/**
 * 지금 탭의 지도로 현재 위치를 보여 줄 수 있는지. 주변 매장이 다른 탭에 있거나,
 * 매장이 멀어 다른 나라에 있을 수 있으면(카카오맵에는 일본 지도가 없음) 전체 탭으로 옮겨야 합니다.
 */
export function fitsTab(all: MapPlace[], inTab: MapPlace[], here: LatLng): boolean {
  const { near, nearest } = nearbyPlaces(all, here)
  if (near.length > 0) return near.every((n) => inTab.includes(n.place))
  return nearest !== null && nearest.km <= SAME_AREA_KM && inTab.includes(nearest.place)
}

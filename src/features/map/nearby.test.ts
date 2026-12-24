import { expect, test } from 'vitest'
import { distanceKm, fitsTab, formatDistance, nearbyPlaces } from './nearby'
import type { MapPlace } from './places'

const at = (id: string, lat: number, lng: number) => ({ cafe: { id, lat, lng } }) as MapPlace
const SEOUL = { lat: 37.5665, lng: 126.978 }

test('내 주변: 직선거리로 가까운 순, 5km 밖은 빼고 가장 가까운 곳은 따로 알려 준다', () => {
  // 서울~부산은 약 325km
  expect(distanceKm(SEOUL, { lat: 35.1796, lng: 129.0756 })).toBeCloseTo(325, -1)
  const far = at('far', 35.1796, 129.0756)
  const near = at('near', 37.57, 126.98)
  const mid = at('mid', 37.59, 126.98)
  const r = nearbyPlaces([far, mid, near], SEOUL)
  expect(r.near.map((n) => n.place.cafe.id)).toEqual(['near', 'mid'])
  expect(nearbyPlaces([far], SEOUL)).toMatchObject({ near: [], nearest: { place: far } })
  expect(nearbyPlaces([], SEOUL).nearest).toBeNull()
})

test('지금 탭에서 볼 수 있는지: 주변 매장이 다른 탭에 있거나 매장이 멀면 전체 탭으로', () => {
  const seoul = at('kr', 37.57, 126.98)
  const kyoto = at('jp', 35.0037, 135.7697)
  const FUKUOKA = { lat: 33.59, lng: 130.4 }
  expect(fitsTab([seoul, kyoto], [seoul], SEOUL)).toBe(true)
  expect(fitsTab([seoul, kyoto], [kyoto], SEOUL)).toBe(false)
  // 일본의 새 도시: 가장 가까운 곳이 한국 매장이어도 카카오맵으로는 볼 수 없음
  expect(fitsTab([seoul], [seoul], FUKUOKA)).toBe(false)
  expect(fitsTab([], [], SEOUL)).toBe(false)
})

test('거리 글자', () => {
  expect([0.004, 0.348, 0.998, 1.24, 24.4].map(formatDistance)).toEqual([
    '0m',
    '350m',
    '1.0km',
    '1.2km',
    '24km',
  ])
})

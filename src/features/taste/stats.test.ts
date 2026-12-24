import { expect, test } from 'vitest'
import { makeRecord } from '../../test/records'
import { countryVisits, flavorCloud, monthlyVisits, spending, topCafes } from './stats'

const JP = { id: 'jp', name: '喫茶', country: 'JP' }
const records = [
  // 한 방문의 두 잔은 방문 한 번
  makeRecord({ id: 'a', visitId: 'v1', visitedAt: '2026-12-14', price: 6000, currency: 'KRW' }),
  makeRecord({ id: 'b', visitId: 'v1', visitedAt: '2026-12-14', price: 5000, currency: 'KRW' }),
  makeRecord({ id: 'c', visitId: 'v2', visitedAt: '2026-01-02', cafe: JP, price: 700 }),
  makeRecord({ id: 'd', visitId: 'v3', visitedAt: '2025-12-31', cafe: JP }),
]

test('통계: 최근 12개월 방문을 나라별로 세고(빈 달 포함), 전체 방문은 기간과 상관없이 센다', () => {
  const months = monthlyVisits(records, new Date(2026, 11, 24))
  expect(months).toHaveLength(12)
  expect(months[0]).toEqual({ key: '2026-12', kr: 1, jp: 0 })
  expect(months[1]).toEqual({ key: '2026-11', kr: 0, jp: 0 })
  expect(months[11]).toEqual({ key: '2026-01', kr: 0, jp: 1 })
  expect(countryVisits(records)).toEqual({ kr: 1, jp: 2 })
})

test('통계: 원과 엔을 따로 더하고, 통화가 없으면 매장 나라의 통화로 본다', () => {
  expect(spending(records)).toEqual([
    { code: 'KRW', total: 11000, drinks: 2 },
    { code: 'JPY', total: 700, drinks: 1 },
  ])
  expect(spending([makeRecord()])).toEqual([])
})

test('통계: 많이 간 매장은 방문 수 순', () => {
  expect(topCafes(records).map((c) => [c.cafe.id, c.visits])).toEqual([
    ['jp', 2],
    ['c1', 1],
  ])
})

test('향미 구름: 자주 고른 세부 향미일수록 크고, 직접 적은 태그는 그대로 보인다', () => {
  const cloud = flavorCloud([
    ...Array.from({ length: 5 }, (_, i) =>
      makeRecord({ id: String(i), flavorTags: ['꽃 · 자스민'] }),
    ),
    makeRecord({ id: 'x', flavorTags: ['군고구마'] }),
  ])
  expect(cloud).toEqual([
    { tag: '꽃 · 자스민', label: '자스민', count: 5, size: 5 },
    { tag: '군고구마', label: '군고구마', count: 1, size: 1 },
  ])
  expect(flavorCloud([])).toEqual([])
})

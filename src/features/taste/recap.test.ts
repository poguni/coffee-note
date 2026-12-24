import { expect, test } from 'vitest'
import { makeRecord } from '../../test/records'
import { recapYears, yearRecap } from './recap'

const JP = { id: 'jp', name: '喫茶', country: 'JP', city: '교토' }
const records = [
  makeRecord({ id: 'a', visitId: 'v1', visitedAt: '2026-12-14', stars: 4.5 }),
  makeRecord({ id: 'b', visitId: 'v1', visitedAt: '2026-12-14', stars: 3 }),
  makeRecord({ id: 'c', visitId: 'v2', visitedAt: '2026-05-02', stars: 4.5, reorder: 'yes' }),
  makeRecord({ id: 'd', visitId: 'v3', visitedAt: '2026-01-01', stars: 4, cafe: JP, price: 700 }),
  makeRecord({ id: 'e', visitId: 'v4', visitedAt: '2025-12-31', stars: 5, cafe: JP }),
]

test('결산: 기록이 있는 해만 최근 순으로, 그 해의 기록만 센다', () => {
  expect(recapYears(records)).toEqual([2026, 2025])
  const r = yearRecap(records, 2026)!
  expect(r).toMatchObject({ drinks: 4, cafes: 2, avgStars: 4, visits: { kr: 2, jp: 1 } })
  expect(r.spent).toEqual([{ code: 'JPY', total: 700, drinks: 1 }])
  expect(yearRecap(records, 2025)!.topDrinks.map((d) => d.id)).toEqual(['e'])
  expect(yearRecap(records, 2024)).toBeNull()
})

test('결산: 점수가 같으면 다시 주문하고 싶은 잔이, 그다음 최근 잔이 앞선다', () => {
  expect(yearRecap(records, 2026)!.topDrinks.map((d) => d.id)).toEqual(['c', 'a', 'd'])
})

test('결산: 올해의 카페는 방문 수, 같으면 평균 점수로 고른다. 한 방문의 여러 잔은 한 번', () => {
  expect(yearRecap(records, 2026)!.topCafe).toMatchObject({ cafe: { id: 'c1' }, visits: 2 })
  const tie = [records[1], records[3]]
  expect(yearRecap(tie, 2026)!.topCafe.cafe.id).toBe('jp')
})

test('결산: 도시별 방문과 매장 수, 도시가 없으면 동네나 나라로 묶는다', () => {
  const extra = [
    makeRecord({ id: 'x', visitId: 'x', cafe: { ...JP, id: 'j2', city: null, district: '祇園' } }),
    makeRecord({ id: 'y', visitId: 'y', cafe: { ...JP, id: 'j3', city: null, district: null } }),
  ]
  expect(
    yearRecap([...records, ...extra], 2026)!.cities.map((c) => [c.label, c.visits, c.cafes]),
  ).toEqual([
    ['서울', 2, 1],
    ['교토', 1, 1],
    // 한자는 한국어 읽기(기원) 순서로 놓입니다
    ['祇園', 1, 1],
    ['일본 그 밖의 곳', 1, 1],
  ])
})

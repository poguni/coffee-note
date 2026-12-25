import { expect, test } from 'vitest'
import { FLAVOR_GROUPS, flavorTag } from '../../content/flavors'
import { makeRecord } from '../../test/records'
import { badgeGroups, badgeTotals } from './badges'

const group = (records: Parameters<typeof badgeGroups>[0], id: string) =>
  badgeGroups(records).find((g) => g.id === id)!

test('배지: 기록 순서와 상관없이 목표를 채운 방문일에 받고, 같은 매장은 한 번만 센다', () => {
  const visits = [5, 1, 4, 2, 3].map((n) =>
    makeRecord({ id: `d${n}`, visitedAt: `2026-01-0${n}`, cafe: { id: `j${n}`, country: 'JP' } }),
  )
  const again = makeRecord({ id: 'x', visitedAt: '2026-01-09', cafe: { id: 'j1', country: 'JP' } })
  const jp = group([again, ...visits], 'jp-cafes')
  expect(jp.count).toBe(5)
  expect(jp.badges).toEqual([
    { goal: 5, earnedAt: '2026-01-05' },
    { goal: 10, earnedAt: null },
    { goal: 30, earnedAt: null },
  ])
  expect(group(visits, 'kr-cafes').count).toBe(0)
  expect(group(visits.slice(1), 'jp-cafes').badges[0].earnedAt).toBeNull()
})

test('배지: 블렌드의 산지는 나라마다 세고, 비어 있으면 세지 않는다', () => {
  const records = [
    '에티오피아, 콜롬비아',
    'ケニア、ブラジル',
    ' 에티오피아 ',
    '미국(하와이)',
    '',
    null,
  ].map((origin_country, i) => makeRecord({ id: String(i), bean: { origin_country } }))
  expect(group([...records, makeRecord({ id: 'n' })], 'origins').count).toBe(5)
})

test('배지: 도시는 나라별로 구분하고, 기타 가공 방식과 직접 적은 향미는 세지 않는다', () => {
  const records = [
    makeRecord({ id: 'a', bean: { process: 'other' }, flavorTags: ['군고구마'] }),
    makeRecord({ id: 'b', bean: { process: 'washed' }, cafe: { city: null } }),
  ]
  expect(group(records, 'cities').count).toBe(1)
  expect(group(records, 'processes').count).toBe(1)
  expect(group(records, 'flavors').count).toBe(0)
})

test('배지: 향미 범주를 모두 찾으면 마지막 향미 배지까지 받는다', () => {
  const all = makeRecord({ flavorTags: FLAVOR_GROUPS.map((g) => flavorTag(g, g.tags[0])) })
  const flavors = group([all], 'flavors')
  expect(flavors.badges.every((b) => b.earnedAt)).toBe(true)
  expect(flavors.badges.at(-1)!.goal).toBe(FLAVOR_GROUPS.length)
  expect(badgeTotals(badgeGroups([]))).toEqual({ earned: 0, all: 20 })
})

import { describe, expect, test } from 'vitest'
import { groupWishes } from '../wishlist/group'
import {
  type CafeRow,
  initialTab,
  journeyPath,
  pinAriaLabel,
  pinCode,
  pinLabel,
  pinSize,
  pinTone,
  placesForTab,
  providerFor,
  toMapPlaces,
  visitedCounts,
} from './places'

function cafe(id: string, over: Partial<CafeRow> = {}): CafeRow {
  return {
    id,
    name: `매장 ${id}`,
    name_alias: null,
    country: 'KR',
    city: '서울',
    district: '성수',
    city_en: 'SEOUL',
    address: null,
    road_address: null,
    building_name: null,
    provider: 'kakao',
    provider_place_id: id,
    coords_fetched_at: null,
    lat: 37.5,
    lng: 127,
    tags: [],
    is_wishlist: false,
    created_at: `2026-01-01T00:00:${id.length}0Z`,
    visits: [],
    ...over,
  }
}

const visit = (id: string, visited_at: string, drinks: { id: string; overall: number }[] = []) => ({
  id,
  visited_at,
  created_at: `${visited_at}T09:00:00Z`,
  drinks: drinks.map((d, i) => ({
    ...d,
    name: `잔 ${d.id}`,
    created_at: `${visited_at}T09:0${i}:00Z`,
  })),
})

describe('toMapPlaces', () => {
  test('방문 수, 마지막 방문, 가장 최근 한 잔과 점수를 모은다', () => {
    const [p] = toMapPlaces([
      cafe('a', {
        visits: [
          visit('v2', '2026-12-14', [
            { id: 'd2', overall: 6 },
            { id: 'd3', overall: 9 },
          ]),
          visit('v1', '2024-01-15', [{ id: 'd1', overall: 4 }]),
        ],
      }),
    ])
    expect(p).toMatchObject({
      wish: false,
      visitCount: 2,
      lastVisitedAt: '2026-12-14',
      latest: { id: 'd3', name: '잔 d3', stars: 4.5 },
    })
  })

  test('평균 점수는 모든 방문의 모든 잔, 대표 사진은 사진이 있는 가장 최근 방문의 대표 사진', () => {
    const photo = (thumb_path: string, is_cover: boolean, sort_order: number) => ({
      thumb_path,
      is_cover,
      sort_order,
    })
    const [p] = toMapPlaces([
      cafe('a', {
        visits: [
          { ...visit('v3', '2026-12-20', [{ id: 'd4', overall: 10 }]), photos: [] },
          {
            ...visit('v2', '2026-12-14', [
              { id: 'd2', overall: 6 },
              { id: 'd3', overall: 9 },
            ]),
            photos: [photo('v2-b', false, 1), photo('v2-cover', true, 0)],
          },
          {
            ...visit('v1', '2024-01-15', [{ id: 'd1', overall: 4 }]),
            photos: [photo('v1', true, 0)],
          },
        ],
      }),
    ])
    // (5 + 3 + 4.5 + 2) / 4 = 3.625 → 3.6
    expect(p.avgStars).toBe(3.6)
    expect(p.coverThumb).toBe('v2-cover')
  })

  test('가 보고 싶은 곳은 평균 점수와 대표 사진이 없다', () => {
    const [p] = toMapPlaces([cafe('w', { is_wishlist: true })])
    expect([p.avgStars, p.coverThumb]).toEqual([null, null])
  })

  test('방문 없는 매장은 가 보고 싶은 곳일 때만 남는다', () => {
    const places = toMapPlaces([cafe('a'), cafe('b', { is_wishlist: true })])
    expect(places.map((p) => [p.cafe.id, p.wish, p.latest])).toEqual([['b', true, null]])
  })

  test('번호는 나라별 첫 방문 순서, 가 보고 싶은 곳은 따로 센다', () => {
    const places = toMapPlaces([
      cafe('late', { visits: [visit('v1', '2026-12-01')] }),
      cafe('early', { visits: [visit('v2', '2024-05-01')] }),
      cafe('jp', { country: 'JP', visits: [visit('v3', '2026-12-20')] }),
      cafe('w', { is_wishlist: true }),
    ])
    const code = (id: string) => pinCode(places.find((p) => p.cafe.id === id)!)
    expect([code('early'), code('late'), code('jp'), code('w')]).toEqual([
      'KR-01',
      'KR-02',
      'JP-01',
      'WISH-1',
    ])
  })
})

describe('탭', () => {
  const places = toMapPlaces([
    cafe('kakao', { visits: [visit('v1', '2026-12-01')] }),
    cafe('google', { country: 'JP', provider: 'google', visits: [visit('v2', '2026-12-02')] }),
    cafe('wish', { country: 'JP', provider: 'google', is_wishlist: true }),
  ])
  const ids = (tab: 'kr' | 'jp' | 'all', wish = true) =>
    placesForTab(places, tab, wish).map((p) => p.cafe.id)

  test('한국 탭은 카카오맵, 일본·전체 탭은 구글 지도', () => {
    expect([providerFor('kr'), providerFor('jp'), providerFor('all')]).toEqual([
      'kakao',
      'google',
      'google',
    ])
  })

  test('탭마다 그 나라 매장, 가 보고 싶은 곳은 켜고 끌 수 있다', () => {
    expect(ids('kr')).toEqual(['kakao'])
    expect(ids('jp')).toEqual(['google', 'wish'])
    expect(ids('jp', false)).toEqual(['google'])
    expect(ids('all')).toEqual(['kakao', 'google', 'wish'])
  })

  test('구글에서 찾은 매장은 한국이어도 카카오맵에 그리지 않는다', () => {
    const kr = toMapPlaces([cafe('g', { provider: 'google', visits: [visit('v', '2026-12-01')] })])
    expect(placesForTab(kr, 'kr', true)).toEqual([])
    expect(placesForTab(kr, 'all', true)).toHaveLength(1)
  })

  test('처음 여는 탭: 마지막 탭, 없으면 기본 국가', () => {
    expect(initialTab('all', 'KR')).toBe('all')
    expect(initialTab(null, 'JP')).toBe('jp')
    expect(initialTab(null, 'KR')).toBe('kr')
  })

  test('지도 머리말의 매장 수는 다녀온 곳만 센다', () => {
    expect(visitedCounts(places)).toEqual({ KR: 1, JP: 1 })
  })
})

describe('핀 이름', () => {
  const [p] = toMapPlaces([
    cafe('a', {
      name: '喫茶ソワレ',
      name_alias: '소와레',
      city: '교토',
      district: '真町',
      country: 'JP',
      visits: [visit('v', '2024-01-15')],
    }),
  ])

  test('이름표는 별칭(브루 랩은 번호), 낭독 이름은 이름표 글자로 시작한다', () => {
    expect(pinLabel(p, false)).toBe('소와레')
    expect(pinLabel(p, true)).toBe('JP-01')
    expect(pinAriaLabel(p, '소와레')).toBe('소와레, 喫茶ソワレ, 교토 真町, 방문 1회')
    expect(pinAriaLabel(p, '喫茶ソワレ')).toBe('喫茶ソワレ, 교토 真町, 방문 1회')
  })
})

describe('groupWishes', () => {
  test('가 보고 싶은 곳만 한국 → 일본, 도시별로 묶는다 (도시 없으면 도시 미정)', () => {
    const groups = groupWishes(
      toMapPlaces([
        cafe('k', { is_wishlist: true, name: '나 카페' }),
        cafe('k2', { is_wishlist: true, name: '가 카페' }),
        cafe('j', { is_wishlist: true, country: 'JP', city: '교토' }),
        cafe('j2', { is_wishlist: true, country: 'JP', city: null }),
        cafe('visited', { visits: [visit('v', '2026-12-01')] }),
      ]),
    )
    expect(
      groups.map((g) => [g.country, g.cities.map((c) => [c.city, c.places.map((p) => p.cafe.id)])]),
    ).toEqual([
      ['KR', [['서울', ['k2', 'k']]]],
      [
        'JP',
        [
          ['교토', ['j']],
          ['도시 미정', ['j2']],
        ],
      ],
    ])
  })
})

test('커피 여정선: 매장과 상관없이 방문한 순서대로 잇고, 같은 매장에 이어서 간 것은 한 점으로 본다', () => {
  const places = toMapPlaces([
    cafe('a', {
      lat: 1,
      visits: [visit('v1', '2026-01-01'), visit('v2', '2026-01-02'), visit('v4', '2026-03-01')],
    }),
    cafe('b', { lat: 2, country: 'JP', visits: [visit('v3', '2026-02-01')] }),
    cafe('w', { lat: 3, is_wishlist: true }),
  ])
  expect(journeyPath(places).map((p) => p.lat)).toEqual([1, 2, 1])
  expect(journeyPath(places.filter((p) => p.cafe.id === 'a'))).toEqual([])
})

test('핀 크기는 방문 횟수, 색의 진하기는 평균 점수로 정한다', () => {
  expect([0, 1, 2, 3, 4, 20].map(pinSize)).toEqual([1, 1, 2, 2, 3, 3])
  expect([4.2, 4, 3.9, 3, 2.9, null].map(pinTone)).toEqual([
    'high',
    'high',
    'mid',
    'mid',
    'low',
    'low',
  ])
})

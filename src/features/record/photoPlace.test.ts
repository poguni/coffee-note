import { describe, expect, it } from 'vitest'
import type { PlaceResult } from '../../lib/places'
import { countryAt, nearSuggestions, photoSpot } from './photoPlace'
import type { Cafe, PhotoDraft } from './types'

const photo = (lat: number | null, lng: number | null) =>
  ({ key: 'k', kind: 'drink', prepared: { exif: { lat, lng } } }) as unknown as PhotoDraft

describe('photoSpot', () => {
  it('위치가 있는 첫 사진을 쓰고, 없으면 null', () => {
    const uploaded = { key: 'a', kind: 'cafe' } as PhotoDraft
    expect(
      photoSpot([
        uploaded,
        photo(null, null),
        photo(48.86, 2.35),
        photo(37.5, 127),
        photo(35, 135),
      ]),
    ).toEqual({
      lat: 37.5,
      lng: 127,
    })
    expect(photoSpot([uploaded, photo(null, null)])).toBeNull()
  })
})

describe('countryAt', () => {
  it.each([
    ['서울', 37.57, 126.98, 'KR'],
    ['제주', 33.25, 126.56, 'KR'],
    ['부산', 35.16, 129.16, 'KR'],
    ['거제', 34.8, 128.7, 'KR'],
    ['호미곶', 36.08, 129.57, 'KR'],
    ['울릉도', 37.48, 130.9, 'KR'],
    ['쓰시마', 34.2, 129.29, 'JP'],
    ['고토', 32.7, 128.84, 'JP'],
    ['후쿠오카', 33.59, 130.4, 'JP'],
    ['마쓰에', 35.47, 133.05, 'JP'],
    ['교토', 35.0, 135.77, 'JP'],
    ['삿포로', 43.06, 141.35, 'JP'],
    ['나하', 26.21, 127.68, 'JP'],
    ['타이베이', 25.03, 121.56, null],
    ['평양', 39.02, 125.75, null],
    ['블라디보스토크', 43.12, 131.9, null],
    ['파리', 48.86, 2.35, null],
  ])('%s', (_, lat, lng, country) => {
    expect(countryAt({ lat, lng })).toBe(country)
  })
})

describe('nearSuggestions', () => {
  const spot = { lat: 37.5, lng: 127 }
  const cafe = (id: string, lat: number | null, placeId: string | null = null) =>
    ({ id, lat, lng: 127, provider: 'kakao', provider_place_id: placeId }) as Cafe
  const place = (placeId: string, lat: number) =>
    ({ provider: 'kakao', placeId, lat, lng: 127 }) as PlaceResult

  it('가까운 저장 매장을 앞에 두고, 멀거나 좌표가 없는 매장과 겹치는 결과는 뺀다', () => {
    const list = nearSuggestions(
      spot,
      [cafe('far', 37.6), cafe('none', null), cafe('near', 37.502, 'p1')],
      [place('p3', 37.501), place('p1', 37.502), place('p2', 37.5)],
    )
    expect(list.map((s) => (s.kind === 'saved' ? s.cafe.id : s.place.placeId))).toEqual([
      'near',
      'p2',
      'p3',
    ])
  })

  it('300m 경계를 살짝 넘은 저장 매장도 검색에 나오면 보여 준다', () => {
    const list = nearSuggestions(spot, [cafe('edge', 37.5028, 'p1')], [place('p1', 37.5026)])
    expect(list.map((s) => s.kind)).toEqual(['saved'])
  })
})

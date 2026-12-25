import { expect, test } from 'vitest'
import { makeRecord } from '../../test/records'
import type { MapPlace } from '../map/places'
import type { Cafe } from '../record/types'
import { moveWish, parseRating, sortWishes } from './order'
import { regionOf, regionTabs, wishArea } from './regions'

const cafe = (over: Partial<Cafe>) => makeRecord({ cafe: { address: null, ...over } }).cafe
const place = (over: Partial<Cafe>, more: Partial<MapPlace> = {}) =>
  ({ cafe: cafe(over), wish: true, no: 1, wishOrder: null, ...more }) as MapPlace

test('지역: 한국은 주소의 시·도로, 일본은 도시로 나눈다', () => {
  const kr = (address: string | null, city: string | null = null) =>
    regionOf(cafe({ address, city }))
  expect(kr('서울 영등포구 문래동1가 58-22')).toBe('서울')
  expect(kr('제주특별자치도 서귀포시 안덕면 1')).toBe('제주도')
  expect(kr('경기 광주시 오포읍 1', '광주')).toBe('경기도')
  expect(kr('광주 동구 동명동 1')).toBe('전라도')
  expect(kr('대구 중구 동성로 1')).toBe('경상도')
  expect(kr('세종특별자치시 나성동 1')).toBe('충청도')
  expect(kr(null, '부산')).toBe('부산')
  expect(kr(null)).toBe('그 밖의 지역')
  expect(regionOf(cafe({ country: 'JP', city: '교토' }))).toBe('교토')
})

test('지역 탭: 주요 지역은 늘 있고, 일본의 다른 도시는 일본 소도시로 모은다', () => {
  const wishes = [
    place({ country: 'JP', city: '고베' }),
    place({ country: 'JP', city: '가나자와' }),
    place({ country: 'JP', city: '오타루' }),
    place({ country: 'JP', city: null }),
    place({ country: 'JP', city: '교토' }),
    place({ address: '서울 종로구 수송동 58' }),
  ]
  expect(regionTabs(wishes, 'JP').map((t) => `${t.label} ${t.count}`)).toEqual([
    '도쿄 0',
    '요코하마 0',
    '오사카 0',
    '교토 1',
    '고베 1',
    '후쿠오카 0',
    '나고야 0',
    '삿포로 0',
    '일본 소도시 2',
    '그 밖의 지역 1',
  ])
  expect(regionTabs(wishes, 'KR')).toHaveLength(8)
})

test('주소 줄: 도시와 구, 동 이름을 적고, 직접 고친 동네는 그대로 둔다', () => {
  const area = (address: string | null, city: string, district: string | null) =>
    wishArea(cafe({ address, city, district }))
  expect(area('서울 영등포구 문래동1가 58-22', '서울', '문래')).toBe('서울 영등포구 문래동')
  expect(area('서울 종로구 종로3가 1', '서울', '종로')).toBe('서울 종로구 종로')
  expect(area('제주특별자치도 제주시 애월읍 1', '제주', '애월읍')).toBe('제주 애월읍')
  expect(area('서울 성동구 성수동2가 1', '서울', '서울숲')).toBe('서울 성동구 서울숲')
  expect(area('부산 영도구 봉래동2가 1', '부산', '봉래')).toBe('부산 영도구 봉래동')
  expect(area('경기 성남시 분당구 정자동 1', '성남', '정자')).toBe('성남 분당구 정자동')
  expect(area('서울 중구 을지로 1', '서울', '중구')).toBe('서울 중구')
  expect(area('서울 영등포구 문래동1가 1', '서울', '영등포구 문래동')).toBe('서울 영등포구 문래동')
  expect(area(null, '서울', '성수')).toBe('서울 성수')
  expect(wishArea(cafe({ country: 'JP', city: '교토', district: '真町' }))).toBe('교토 真町')
})

test('순서: 정한 순서가 먼저, 나머지는 담은 순서. 지역 안에서 옮기면 다른 지역은 그대로', () => {
  const list = [
    place({ id: 'new2' }, { no: 4 }),
    place({ id: 'b' }, { no: 1, wishOrder: 2 }),
    place({ id: 'new1' }, { no: 3 }),
    place({ id: 'a' }, { no: 2, wishOrder: 1 }),
    place({ id: 'visited' }, { wish: false }),
  ]
  expect(sortWishes(list).map((p) => p.cafe.id)).toEqual(['a', 'b', 'new1', 'new2'])
  expect(moveWish(['s1', 'b1', 's2', 'b2', 's3'], ['s1', 's2', 's3'], 2, 0)).toEqual([
    's3',
    'b1',
    's1',
    'b2',
    's2',
  ])
})

test('별점: 0~5점, 소수 한 자리만 받고 빈 칸은 지운다', () => {
  expect(['4.7', ' 4,7 ', '5', '5.0', '0'].map(parseRating)).toEqual([4.7, 4.7, 5, 5, 0])
  expect(parseRating('')).toBeNull()
  expect(['5.1', '4.75', '6', '-1', '사점'].map(parseRating)).toEqual(Array(5).fill(undefined))
})

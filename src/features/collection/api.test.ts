import { expect, test } from 'vitest'
import { type CollectionCafe, searchCafes, sortCafes } from './api'

const cafe = (name: string, rest: Partial<CollectionCafe>): CollectionCafe => ({
  id: name,
  name,
  name_alias: null,
  country: 'KR',
  city: null,
  district: null,
  address: null,
  visited: true,
  wish: false,
  ...rest,
})
const soiree = cafe('喫茶ソワレ', { name_alias: '소와레', country: 'JP', city: '교토' })
const mono = cafe('모노 로스터스', {
  city: '서울',
  district: '성수',
  address: '서울 성동구 성수동2가 315-63',
})
const center = cafe('센터커피', {
  city: '서울',
  district: '성수',
  address: '서울 성동구 성수동1가 1',
})
const yeongdo = cafe('영도 브루바', { city: '부산', district: '봉래' })

test('매장 순서: 한국 먼저, 같은 지역끼리 이름순', () => {
  expect(sortCafes([soiree, center, yeongdo, mono]).map((c) => c.name)).toEqual([
    '영도 브루바',
    '모노 로스터스',
    '센터커피',
    '喫茶ソワレ',
  ])
})

test('매장 찾기: 이름·별칭·지역, 빈칸은 무시', () => {
  const all = [mono, center, yeongdo, soiree]
  const found = (q: string) => searchCafes(all, q).map((c) => c.name)
  expect(found('성수동')).toEqual(['모노 로스터스', '센터커피'])
  expect(found('서울 성수동')).toEqual(['모노 로스터스', '센터커피'])
  expect(found('성동구')).toHaveLength(2)
  expect(found('부산 성수동')).toEqual([])
  expect(found('교토')).toEqual(['喫茶ソワレ'])
  expect(found('소와레')).toEqual(['喫茶ソワレ'])
  expect(found('센터 커피')).toEqual(['센터커피'])
  expect(found(' ')).toHaveLength(4)
})

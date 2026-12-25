import { expect, test } from 'vitest'
import type { GooglePlaceResult, KakaoPlaceResult } from '../../lib/places'
import type { CafeIdea } from './ideas'
import { ideaChoice, matchPlace } from './match'

const idea = (name: string, area: string | null = null): CafeIdea => ({
  name,
  area,
  nameKo: null,
  reason: null,
  menu: null,
  url: null,
  query: name,
})
const kakao = (name: string, address = '서울 영등포구 문래동1가 1', isCafe = true) =>
  ({ provider: 'kakao', placeId: name + address, name, address, isCafe }) as KakaoPlaceResult
const google = (name: string, city: string) =>
  ({
    provider: 'google',
    placeId: name,
    name,
    address: '',
    isCafe: true,
    components: [{ text: city, types: ['locality'] }],
  }) as unknown as GooglePlaceResult
const seoul = { country: 'KR', city: '서울' } as const
const kyoto = { country: 'JP', city: '교토' } as const

test('띄어쓰기와 기호가 달라도 이름이 같으면 고르고, 다른 지역의 같은 이름은 거른다', () => {
  const here = kakao('스틸 바이트')
  const far = kakao('스틸바이트', '부산 영도구 봉래동2가 1')
  expect(matchPlace(idea('스틸바이트'), seoul, [far, here])).toBe(here)
  expect(matchPlace(idea('스틸바이트'), seoul, [far])).toBeNull()
})

test('도시 대신 동네를 적었으면 추천의 동네로 지역을 확인한다', () => {
  const place = kakao('연남 커피', '서울 마포구 연남동 1')
  const asked = { country: 'KR', city: '홍대' } as const
  expect(matchPlace(idea('연남 커피', '서울 연남동'), asked, [place])).toBe(place)
})

test('지점이 여럿이거나 카페가 아니면 고르지 않는다', () => {
  const main = kakao('모모스커피 본점')
  const parking = kakao('모모스커피 본점 주차장', undefined, false)
  expect(matchPlace(idea('모모스커피'), seoul, [main, parking])).toBe(main)
  expect(matchPlace(idea('모모스커피'), seoul, [main, kakao('모모스커피 문래점')])).toBeNull()
  expect(matchPlace(idea('없는 카페'), seoul, [main])).toBeNull()
})

test('한 글자로 줄어드는 도시 이름(대구, 안동)도 지역을 확인한다', () => {
  const daegu = { country: 'KR', city: '대구' } as const
  const there = kakao('커피 맛집', '대구 중구 동인동1가 1')
  expect(matchPlace(idea('커피 맛집'), daegu, [kakao('커피 맛집'), there])).toBe(there)
  expect(matchPlace(idea('커피 맛집', '대구 중구'), daegu, [kakao('커피 맛집')])).toBeNull()
  const andong = { country: 'KR', city: '안동' } as const
  expect(matchPlace(idea('커피 맛집'), andong, [kakao('커피 맛집')])).toBeNull()
})

test('이름이 일부만 겹치거나, 같은 이름이어도 카페가 아니거나 동네가 다르면 고르지 않는다', () => {
  expect(matchPlace(idea('온도 로스터스'), seoul, [kakao('온도')])).toBeNull()
  expect(matchPlace(idea('온도'), seoul, [kakao('온도 로스터스')])).toBeNull()
  expect(matchPlace(idea('모모'), seoul, [kakao('모모', undefined, false)])).toBeNull()
  expect(matchPlace(idea('모모'), seoul, [kakao('모모스커피 본점')])).toBeNull()
  expect(matchPlace(idea('온도'), seoul, [kakao('온도 로스터스 강남점')])).toBeNull()
  const gangnam = kakao('모모', '서울 강남구 역삼동 1')
  expect(matchPlace(idea('모모', '서울 문래동'), seoul, [gangnam])).toBeNull()
})

test('일본: 도시를 알 수 없으면 고르지 않고, 추천의 동네에 적힌 도시로도 확인한다', () => {
  const shibuya = { country: 'JP', city: '시부야' } as const
  const osaka = google('喫茶A', '大阪市')
  const tokyo = google('喫茶A', '東京都')
  expect(matchPlace(idea('喫茶A'), shibuya, [osaka])).toBeNull()
  expect(matchPlace(idea('喫茶A', '도쿄 시부야'), shibuya, [osaka, tokyo])).toBe(tokyo)
})

test('일본: 도시가 다르면 거르고, 이름과 동네는 추천의 것을 저장한다', () => {
  const place = google('喫茶ソワレ', '京都市')
  expect(matchPlace(idea('喫茶ソワレ'), kyoto, [google('喫茶ソワレ', '大阪市')])).toBeNull()
  expect(matchPlace(idea('喫茶ソワレ'), kyoto, [place])).toBe(place)
  expect(matchPlace(idea('喫茶ソワレ'), kyoto, [google('喫茶ソワレ 三条店', '京都市')])).toBeNull()
  expect(ideaChoice(idea('ソワレ', '교토시 기온'), kyoto, place)).toMatchObject({
    kind: 'google',
    name: 'ソワレ',
    district: '기온',
  })
})

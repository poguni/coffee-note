import { describe, expect, test } from 'vitest'
import { NO_DETAIL } from '../../features/record/defaults'
import type { DrinkRecord } from '../../features/record/types'
import { cardText, radarPoints } from './cardText'

const base: DrinkRecord = {
  id: 'd1',
  seq: 42,
  name: '에티오피아 구지',
  drinkType: 'black',
  brewMethod: 'pour_over',
  temperature: 'hot',
  stars: 4.5,
  note: null,
  flavorTags: ['꽃 · 자스민', '시트러스 · 레몬', '베리 · 딸기'],
  intensity: {},
  visitId: 'v1',
  visitedAt: '2026-12-14',
  isDetailed: false,
  cafe: {
    id: 'c1',
    name: '모노 로스터스',
    name_alias: null,
    country: 'KR',
    city: '서울',
    district: '성수',
    city_en: 'SEOUL',
    address: null,
    road_address: null,
    building_name: null,
    provider: 'kakao',
    provider_place_id: '1',
    coords_fetched_at: null,
    lat: 37.5,
    lng: 127,
    tags: [],
  },
  photos: [],
  cover: null,
  ...NO_DETAIL,
}

describe('기록 카드 글자 (DESIGN.md 6.3)', () => {
  test('한국 매장: 장소, 날짜, 음료, 기록 번호, 노선, 향미 2개', () => {
    expect(cardText(base)).toMatchObject({
      place: '서울 성수',
      date: '2026.12.14',
      drink: '에티오피아 구지 · 핸드드립',
      code: 'KR-0042',
      route: 'SEOUL · 성수 → 핸드드립',
      tags: ['꽃 · 자스민', '시트러스 · 레몬'],
    })
  })

  test('일본 매장은 노선의 추출 방식을 일본어로', () => {
    const jp = {
      ...base,
      seq: 41,
      brewMethod: 'flannel',
      cafe: { ...base.cafe, country: 'JP', city: '교토', district: '祇園', city_en: 'KYOTO' },
    }
    expect(cardText(jp)).toMatchObject({ code: 'JP-0041', route: 'KYOTO · 祇園 → ネルドリップ' })
  })

  test('도로명 주소가 있으면 도로명 주소 + 건물 이름을 보여 준다 (2026-12-21)', () => {
    const cafe = {
      ...base.cafe,
      address: '서울 종로구 수송동 58',
      road_address: '서울 종로구 삼봉로 81',
      building_name: '두산위브파빌리온',
    }
    expect(cardText({ ...base, cafe }).place).toBe('서울 종로구 삼봉로 81 두산위브파빌리온')
    expect(cardText({ ...base, cafe: { ...cafe, road_address: null } }).place).toBe(
      '서울 종로구 수송동 58',
    )
  })

  test('음료 이름에 이미 추출 방식이 있으면 겹쳐 쓰지 않는다', () => {
    expect(cardText({ ...base, name: '핸드드립 블렌드' }).drink).toBe('핸드드립 블렌드')
  })
})

describe('미니 레이더', () => {
  test('강도 값이 없으면 그리지 않는다', () => {
    expect(radarPoints({})).toBeNull()
  })
  test('5단계는 바깥 꼭짓점', () => {
    const p = radarPoints({ aroma: 5, acidity: 5, sweetness: 5, bitterness: 5, body: 5, finish: 5 })
    expect(p?.split(' ')[0]).toBe('50.0,10.0')
  })
})

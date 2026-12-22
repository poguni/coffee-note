import { describe, expect, test, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: {} }))
const {
  googleMapUrl,
  jaLang,
  kakaoMapUrl,
  mapAppLink,
  parseJapaneseComponents,
  parseKoreanAddress,
} = await import('./places')

describe('한국 주소에서 도시·동네 뽑기 (구현 계획 3장 2)', () => {
  test('특별·광역시', () => {
    expect(parseKoreanAddress('서울 성동구 성수동2가 315-63')).toEqual({
      city: '서울',
      district: '성수',
      city_en: 'SEOUL',
    })
    expect(parseKoreanAddress('부산 영도구 봉래동2가 1-1')).toMatchObject({
      city: '부산',
      district: '봉래',
    })
  })

  test('도는 시·군 이름에서 시·군을 뺀다', () => {
    expect(parseKoreanAddress('강원특별자치도 강릉시 교동 123')).toEqual({
      city: '강릉',
      district: '교동',
      city_en: 'GANGNEUNG',
    })
    expect(parseKoreanAddress('경기 성남시 분당구 정자동 1')).toMatchObject({
      city: '성남',
      district: '정자',
    })
  })

  test('읍·면은 그대로 두고, 영문 표기가 없으면 비운다', () => {
    expect(parseKoreanAddress('제주특별자치도 제주시 애월읍 애월리 1')).toEqual({
      city: '제주',
      district: '애월읍',
      city_en: 'JEJU',
    })
    expect(parseKoreanAddress('경기 양평군 양서면 1')).toEqual({
      city: '양평',
      district: '양서면',
      city_en: null,
    })
  })

  test('빈 주소', () => {
    expect(parseKoreanAddress('')).toEqual({ city: null, district: null, city_en: null })
  })
})

describe('지도 앱에서 열기', () => {
  test('카카오 장소는 장소 페이지, 직접 지정한 곳은 좌표 링크', () => {
    const base = { name: '모노, 로스터스', lat: 37.5, lng: 127.05 }
    expect(kakaoMapUrl({ ...base, provider: 'kakao', provider_place_id: '123' })).toBe(
      'https://place.map.kakao.com/123',
    )
    expect(kakaoMapUrl({ ...base, provider: 'manual', provider_place_id: null })).toBe(
      'https://map.kakao.com/link/map/%EB%AA%A8%EB%85%B8%20%20%EB%A1%9C%EC%8A%A4%ED%84%B0%EC%8A%A4,37.5,127.05',
    )
  })
})

describe('일본 주소 구성 요소에서 도시·동네 뽑기 (M3-2)', () => {
  const c = (text: string, ...types: string[]) => ({ text, types })

  test('표에 있는 시는 한글·영문 표기, 동네는 가장 작은 동네', () => {
    expect(
      parseJapaneseComponents([
        c('日本', 'country'),
        c('京都府', 'administrative_area_level_1'),
        c('京都市', 'locality'),
        c('東山区', 'sublocality_level_1'),
        c('祇園町南側', 'sublocality_level_2'),
      ]),
    ).toEqual({ city: '교토', district: '祇園町南側', city_en: 'KYOTO' })
  })

  test('도쿄 23구는 도시가 도쿄, 동네는 구 이름', () => {
    expect(
      parseJapaneseComponents([
        c('東京都', 'administrative_area_level_1'),
        c('渋谷区', 'locality'),
        c('神南', 'sublocality_level_2'),
      ]),
    ).toEqual({ city: '도쿄', district: '渋谷', city_en: 'TOKYO' })
  })

  test('표에 없는 시는 일본어 이름에서 市를 뺀다, 구성 요소가 없으면 모두 비움', () => {
    expect(
      parseJapaneseComponents([
        c('静岡県', 'administrative_area_level_1'),
        c('熱海市', 'locality'),
      ]),
    ).toEqual({ city: '熱海', district: null, city_en: null })
    expect(parseJapaneseComponents([])).toEqual({ city: null, district: null, city_en: null })
  })
})

describe('구글 지도에서 열기 (M-07)', () => {
  test('구글 매장은 장소 ID, 그 밖에는 좌표', () => {
    expect(
      googleMapUrl({
        provider: 'google',
        provider_place_id: 'ChIJabc',
        name: '喫茶 ソワレ',
        lat: 35,
        lng: 135.7,
      }),
    ).toBe(
      'https://www.google.com/maps/search/?api=1&query=%E5%96%AB%E8%8C%B6%20%E3%82%BD%E3%83%AF%E3%83%AC&query_place_id=ChIJabc',
    )
    expect(
      googleMapUrl({ provider: 'manual', provider_place_id: null, name: 'x', lat: 35, lng: 135.7 }),
    ).toBe('https://www.google.com/maps/search/?api=1&query=35,135.7')
  })
})

describe('지도 앱 링크 고르기 (구글 매장은 카카오로 열지 않음)', () => {
  const cafe = (country: string, provider: string) => ({
    country,
    provider,
    provider_place_id: provider === 'manual' ? null : 'id1',
    name: '카페',
    lat: 35,
    lng: 135,
  })
  test.each([
    ['KR', 'kakao', '카카오맵에서 열기'],
    ['KR', 'manual', '카카오맵에서 열기'],
    ['JP', 'google', '구글 지도에서 열기'],
    ['JP', 'manual', '구글 지도에서 열기'],
    ['KR', 'google', '구글 지도에서 열기'],
  ])('%s · %s → %s', (country, provider, label) => {
    expect(mapAppLink(cafe(country, provider)).label).toBe(label)
  })
})

describe('일본어 읽기 표시', () => {
  test('가나·한자가 있으면 ja, 한글·영문만이면 없음', () => {
    expect(jaLang('喫茶ソワレ')).toBe('ja')
    expect(jaLang('소와레')).toBeUndefined()
    expect(jaLang('Weekenders')).toBeUndefined()
    expect(jaLang(null)).toBeUndefined()
  })
})

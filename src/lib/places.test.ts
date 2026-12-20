import { describe, expect, test, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: {} }))
const { kakaoMapUrl, parseKoreanAddress } = await import('./places')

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

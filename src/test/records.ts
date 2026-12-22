import { NO_DETAIL } from '../features/record/defaults'
import type { Bean, Cafe, DrinkRecord } from '../features/record/types'

/** 단위 테스트용 한 잔 (필요한 값만 바꿔 씀) */
export function makeRecord(
  over: Partial<Omit<DrinkRecord, 'cafe' | 'bean'>> & {
    cafe?: Partial<Cafe>
    bean?: Partial<Bean> | null
  } = {},
): DrinkRecord {
  const { cafe, bean, ...rest } = over
  return {
    id: 'd1',
    seq: 1,
    name: '에티오피아 구지',
    drinkType: 'black',
    brewMethod: 'pour_over',
    temperature: 'hot',
    stars: 4,
    note: null,
    flavorTags: [],
    intensity: {},
    visitId: 'v1',
    visitedAt: '2026-12-14',
    isDetailed: false,
    photos: [],
    cover: null,
    ...NO_DETAIL,
    ...rest,
    bean:
      bean === undefined || bean === null
        ? null
        : {
            id: 'b1',
            name: null,
            roaster: null,
            origin_country: null,
            origin_region: null,
            varieties: [],
            process: null,
            roast_level: null,
            roaster_notes: [],
            is_blend: null,
            ...bean,
          },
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
      ...cafe,
    },
  }
}

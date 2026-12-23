import type { PhotoKind } from '../../content/drinks'
import type { CafeRatingKey } from '../../content/options'
import type { GooglePlaceResult, KakaoPlaceResult } from '../../lib/places'
import type { PreparedPhoto } from '../../lib/photo'
import type { Stars } from '../../lib/score'

export interface Cafe {
  id: string
  name: string
  name_alias: string | null
  country: string
  city: string | null
  district: string | null
  city_en: string | null
  address: string | null
  road_address: string | null
  building_name: string | null
  provider: string
  provider_place_id: string | null
  /** 구글 매장의 좌표를 받은 시각 (30일 안에 다시 받음, 구현 계획 M3-0) */
  coords_fetched_at: string | null
  /** 구글에서 없어진 장소는 좌표를 지워 비어 있습니다 (지도에 그리지 않음) */
  lat: number | null
  lng: number | null
  /** 매장 특징 태그 (PRD 5.7) */
  tags: string[]
}

export interface Photo {
  id: string
  kind: PhotoKind
  drink_id: string | null
  storage_path: string
  thumb_path: string
  is_cover: boolean
  sort_order: number
}

/** 원두 정보 (PRD 5.2, cn_beans) */
export interface Bean {
  id: string
  name: string | null
  roaster: string | null
  origin_country: string | null
  origin_region: string | null
  varieties: string[]
  process: string | null
  roast_level: 'light' | 'medium' | 'dark' | null
  roaster_notes: string[]
  is_blend: boolean | null
}

/** 매장 평가 (cn_visits, PRD 5.7). 점수는 원두 0.5 단위(0이면 매기지 않음) */
export interface VisitRating {
  ratings: Record<CafeRatingKey, Stars>
  revisit: 'yes' | 'maybe' | 'no' | null
  memo: string | null
}

/** 카드·상세에서 쓰는 한 잔 */
export interface DrinkRecord {
  id: string
  seq: number
  name: string
  drinkType: string
  brewMethod: string | null
  temperature: 'hot' | 'ice' | null
  stars: Stars
  note: string | null
  flavorTags: string[]
  /** 컵 노트를 보기 전에 고른 향미 (블라인드 기록, E-07). 하지 않았으면 빈 배열 */
  blindTags: string[]
  intensity: Record<string, number>
  /** 음료 유형별 항목 (우유·크림·시그니처·디카페인) */
  typeScores: Record<string, number>
  /** 질 체크 (묶음.선택지) */
  qualities: string[]
  reorder: 'yes' | 'maybe' | 'no' | null
  size: string | null
  price: number | null
  currency: string | null
  bean: Bean | null
  visitId: string
  visitedAt: string
  isDetailed: boolean
  visit: VisitRating
  /** 같은 방문에 기록한 잔 수 (방문일·매장을 고치면 모든 잔에 적용됨을 알릴 때) */
  visitDrinkCount: number
  cafe: Cafe
  /** 방문의 사진 (순서대로) */
  photos: Photo[]
  /** 이 잔을 대표하는 사진 */
  cover: Photo | null
}

/** 빠른 기록에서 고른 매장 */
export type CafeChoice =
  | { kind: 'existing'; cafe: Cafe }
  | { kind: 'place'; place: KakaoPlaceResult }
  /** 구글에서 찾은 일본 매장: 이름·동네는 사용자가 확인·고친 값, 별칭은 한국어 이름 (구현 계획 M3-0) */
  | {
      kind: 'google'
      place: GooglePlaceResult
      name: string
      alias: string | null
      district: string | null
    }
  /** 지도에서 직접 지정한 한국 매장: 카카오 좌표→주소로 찾은 주소 */
  | {
      kind: 'manual'
      country: 'KR'
      name: string
      lat: number
      lng: number
      address: string | null
      roadAddress: string | null
      buildingName: string | null
    }
  /** 지도에서 직접 지정한 일본 매장: 구글 지도 위 좌표만 쓰고 이름·별칭·동네는 사용자가 적음 */
  | {
      kind: 'manual'
      country: 'JP'
      name: string
      lat: number
      lng: number
      alias: string | null
      district: string | null
    }

/** 입력 중인 사진 한 장: 이미 올린 사진이거나, 줄여 둔 새 사진 */
export interface PhotoDraft {
  key: string
  kind: PhotoKind
  existing?: Photo
  prepared?: PreparedPhoto
  previewUrl?: string
  /** 자세한 기록: 음료 사진이 연결될 잔 (잔의 key) */
  drinkKey?: string
}

export interface RecordInput {
  cafe: CafeChoice
  visitedAt: string
  name: string
  drinkType: string
  brewMethod: string | null
  temperature: 'hot' | 'ice' | null
  stars: Stars
  note: string
  photos: PhotoDraft[]
}

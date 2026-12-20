import type { PhotoKind } from '../../content/drinks'
import type { PlaceResult } from '../../lib/places'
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
  lat: number
  lng: number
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
  intensity: Record<string, number>
  visitId: string
  visitedAt: string
  isDetailed: boolean
  cafe: Cafe
  /** 방문의 사진 (순서대로) */
  photos: Photo[]
  /** 이 잔을 대표하는 사진 */
  cover: Photo | null
}

/** 빠른 기록에서 고른 매장 */
export type CafeChoice =
  | { kind: 'existing'; cafe: Cafe }
  | { kind: 'place'; place: PlaceResult }
  | {
      kind: 'manual'
      name: string
      lat: number
      lng: number
      address: string | null
      roadAddress: string | null
      buildingName: string | null
    }

/** 입력 중인 사진 한 장: 이미 올린 사진이거나, 줄여 둔 새 사진 */
export interface PhotoDraft {
  key: string
  kind: PhotoKind
  existing?: Photo
  prepared?: PreparedPhoto
  previewUrl?: string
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

import { readDraft } from '../../lib/drafts'
import { googlePlaceDetails } from '../../lib/places'
import { fetchCafe, findSavedCafe } from './api'
import type { CafeChoice, PhotoDraft } from './types'
import { photosForDraft } from './usePhotoPreviews'

/** 빠른 기록 양식의 값 */
export interface QuickValues {
  cafe: CafeChoice | null
  visitedAt: string
  name: string
  quickTypeId: string | null
  temperature: 'hot' | 'ice' | null
  stars: number
  note: string
  photos: PhotoDraft[]
}

/**
 * 기기에 남기는 매장. 저장한 매장은 id만, 구글 매장은 장소 ID와 내가 적은 이름만 남기고
 * 이어 쓸 때 다시 불러옵니다 (구글 주소·좌표를 기기에 쌓지 않음, 구현 계획 M3-0).
 */
type SavedCafe =
  | { kind: 'existing'; id: string }
  | {
      kind: 'google'
      placeId: string
      name: string
      alias: string | null
      district: string | null
    }
  | Extract<CafeChoice, { kind: 'place' | 'manual' }>

export type SavedQuickDraft = Omit<QuickValues, 'cafe'> & { cafe: SavedCafe | null }

export interface RestoredQuick {
  values: QuickValues
  /** 골라 둔 매장을 더는 찾을 수 없음 (지워졌거나 구글 지도에서 사라짐) */
  cafeLost: boolean
}

/** 새 기록의 임시 저장 자리. 매장을 정해 두고 연 기록은 매장마다 따로 둡니다 */
export function quickDraftKey(userId: string, cafeId: string | null): string {
  return cafeId ? `${userId}:new:${cafeId}` : `${userId}:new`
}

export function toSavedQuick(values: QuickValues): SavedQuickDraft {
  return { ...values, cafe: saveCafe(values.cafe), photos: photosForDraft(values.photos) }
}

function saveCafe(cafe: CafeChoice | null): SavedCafe | null {
  if (cafe?.kind === 'existing') return { kind: 'existing', id: cafe.cafe.id }
  if (cafe?.kind === 'google') {
    const { place, name, alias, district } = cafe
    return { kind: 'google', placeId: place.placeId, name, alias, district }
  }
  return cafe
}

async function restoreCafe(saved: SavedCafe | null): Promise<CafeChoice | null> {
  if (saved?.kind === 'existing') {
    const cafe = await fetchCafe(saved.id)
    return cafe && { kind: 'existing', cafe }
  }
  if (saved?.kind === 'google') {
    const mine = await findSavedCafe('google', saved.placeId)
    if (mine) return { kind: 'existing', cafe: mine }
    const found = await googlePlaceDetails(saved.placeId)
    if (!found) return null
    const { placeId, name, alias, district } = saved
    return {
      kind: 'google',
      name,
      alias,
      district,
      place: {
        provider: 'google',
        placeId,
        name,
        address: found.address ?? '',
        roadAddress: null,
        lat: found.lat,
        lng: found.lng,
        category: '',
        isCafe: true,
        components: found.components,
      },
    }
  }
  return saved
}

/** 임시 저장을 읽어 양식의 값으로. 매장을 불러오지 못하면(인터넷 끊김) 오류를 그대로 던집니다 */
export async function loadQuickDraft(key: string): Promise<RestoredQuick | null> {
  const saved = await readDraft<SavedQuickDraft>(key)
  if (!saved) return null
  const cafe = await restoreCafe(saved.cafe)
  return { values: { ...saved, cafe }, cafeLost: Boolean(saved.cafe) && !cafe }
}

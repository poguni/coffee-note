import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { googlePlaceDetails } from '../../lib/places'
import { supabase } from '../../lib/supabase'
import { CAFE_COLUMNS, resolveCafe } from '../record/api'
import type { CafeChoice } from '../record/types'
import { type CafeRow, type MapPlace, toMapPlaces } from './places'

// 기록을 저장·고치기·지울 때 부르는 recordKeys.all('records') 아래에 두어, 지도도 함께 새로 불러옵니다
export const mapKeys = {
  places: ['records', 'map-places'] as const,
}

/** 지도와 가 보고 싶은 카페 목록이 함께 쓰는 매장 목록 (방문 수·최근 한 잔·평균 점수·대표 사진 포함) */
export function useMapPlaces() {
  return useQuery({
    queryKey: mapKeys.places,
    queryFn: async (): Promise<MapPlace[]> => {
      const { data, error } = await supabase
        .from('cn_cafes')
        .select(
          `${CAFE_COLUMNS}, is_wishlist, wish_rating, wish_visited, wish_order, created_at, visits:cn_visits(id, visited_at, created_at, drinks:cn_drinks(id, name, overall, created_at), photos:cn_photos(thumb_path, is_cover, sort_order))`,
        )
      if (error) throw error
      return toMapPlaces((data ?? []) as unknown as CafeRow[])
    },
  })
}

export type WishSaveResult = 'saved' | 'already' | 'visited'

/**
 * 가 보고 싶은 곳으로 저장 (M-06). 매장은 기록과 같은 규칙으로 만들거나 다시 씁니다.
 * 이미 방문 기록이 있는 매장이면 표시하지 않고 'visited'를 돌려줍니다.
 */
export async function saveWishlist(choice: CafeChoice): Promise<WishSaveResult> {
  const { id, created } = await resolveCafe(choice)
  if (!created) {
    const { data, error } = await supabase
      .from('cn_cafes')
      .select('is_wishlist, visits:cn_visits(id)')
      .eq('id', id)
      .single()
    if (error) throw error
    const row = data as unknown as { is_wishlist: boolean; visits: unknown[] }
    if (row.visits.length > 0) return 'visited'
    if (row.is_wishlist) return 'already'
  }
  // 예전에 담았던 매장을 다시 담으면 다녀온 표시와 순서는 새로 시작합니다
  const { error } = await supabase
    .from('cn_cafes')
    .update({ is_wishlist: true, wish_visited: false, wish_order: null })
    .eq('id', id)
  if (error) throw error
  return 'saved'
}

export interface WishPatch {
  wish_rating?: number | null
  wish_visited?: boolean
  wish_order?: number
}

/** 별점·다녀온 표시·순서 저장 */
export async function updateWish(cafeId: string, patch: WishPatch): Promise<void> {
  const { error } = await supabase.from('cn_cafes').update(patch).eq('id', cafeId)
  if (error) throw error
}

/**
 * 가 보고 싶은 곳에서 빼기. 방문 기록이 없는 매장이라 매장째 지웁니다.
 * 산 원두가 있거나 그 사이 다른 기기에서 기록을 남겼다면(외래 키 23503) 표시만 끕니다.
 */
export async function removeWishlist(cafeId: string): Promise<void> {
  const del = await supabase.from('cn_cafes').delete().eq('id', cafeId)
  if (!del.error) return
  if (del.error.code !== '23503') throw del.error
  const { error } = await supabase.from('cn_cafes').update({ is_wishlist: false }).eq('id', cafeId)
  if (error) throw error
}

// ───────── 구글 좌표 30일 갱신 (구현 계획 M3-0) ─────────

/** 이 날수가 지난 좌표는 다시 받습니다 (약관의 30일보다 여유 있게) */
export const REFRESH_AFTER_DAYS = 25
/** 한 번에 다시 받는 매장 수 (장소 검색 함수의 분당 호출 제한 60회 안에서) */
const REFRESH_BATCH = 20
const DAY_MS = 24 * 60 * 60 * 1000

export function isStale(fetchedAt: string | null, now = Date.now()): boolean {
  if (!fetchedAt) return true
  return now - new Date(fetchedAt).getTime() > REFRESH_AFTER_DAYS * DAY_MS
}

/**
 * 오래된 구글 매장 좌표를 장소 ID로 다시 받아 저장합니다. 고친 매장 수를 돌려줍니다.
 * 장소가 없어졌거나 한 곳이 실패해도 나머지는 계속합니다.
 */
export async function refreshStaleCoords(now = Date.now()): Promise<number> {
  const cutoff = new Date(now - REFRESH_AFTER_DAYS * DAY_MS).toISOString()
  const { data, error } = await supabase
    .from('cn_cafes')
    .select(
      'id, provider_place_id, coords_fetched_at, visits:cn_visits(id), purchases:cn_bean_purchases(id)',
    )
    .eq('provider', 'google')
    .lt('coords_fetched_at', cutoff)
    .order('coords_fetched_at', { ascending: true })
    .limit(REFRESH_BATCH)
  if (error) throw error
  let updated = 0
  const rows = (data ?? []) as unknown as {
    id: string
    provider_place_id: string | null
    coords_fetched_at: string | null
    visits: unknown[]
    purchases: unknown[]
  }[]
  for (const row of rows) {
    if (!row.provider_place_id || !isStale(row.coords_fetched_at, now)) continue
    try {
      const place = await googlePlaceDetails(row.provider_place_id)
      if (!place && row.visits.length === 0 && row.purchases.length === 0) {
        // 구글에서 없어진 장소를 가 보고 싶은 곳으로만 담아 두었다면 매장째 지웁니다
        await removeWishlist(row.id)
        updated += 1
        continue
      }
      // 구글에서 없어진 장소(폐업 등)는 좌표를 더 받을 수 없어 약관(30일)에 따라 좌표를 지웁니다.
      // 기록은 남기고 지도에는 그리지 않으며, 구글 연결을 끊어 다시 묻지 않습니다.
      const values = place
        ? { lat: place.lat, lng: place.lng, coords_fetched_at: new Date(now).toISOString() }
        : {
            provider: 'manual',
            provider_place_id: null,
            coords_fetched_at: null,
            lat: null,
            lng: null,
          }
      const res = await supabase.from('cn_cafes').update(values).eq('id', row.id)
      if (res.error) throw res.error
      updated += 1
    } catch (e) {
      console.warn('구글 매장 좌표를 다시 받지 못했어요', e)
    }
  }
  return updated
}

/** 이번에 앱을 연 뒤 좌표를 확인한 사용자 (같은 창에서 다른 계정으로 바꿔 로그인해도 다시 확인) */
const refreshedUsers = new Set<string>()

/** 로그인한 뒤 한 번(앱을 열 때마다) 오래된 구글 좌표를 다시 받습니다. 바뀌면 지도를 다시 불러옵니다 */
export function useRefreshGoogleCoords(userId: string | undefined, onUpdated: () => void) {
  useEffect(() => {
    if (!userId || refreshedUsers.has(userId)) return
    refreshedUsers.add(userId)
    refreshStaleCoords()
      .then((n) => n > 0 && onUpdated())
      .catch((e: unknown) => {
        refreshedUsers.delete(userId)
        console.warn('구글 매장 좌표를 확인하지 못했어요', e)
      })
    // 사용자마다 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])
}

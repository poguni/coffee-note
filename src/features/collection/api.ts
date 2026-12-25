import { useQuery } from '@tanstack/react-query'
import { normalizeQuery } from '../../content/glossary'
import { supabase } from '../../lib/supabase'
import { mapKeys } from '../map/api'
import type { Cafe } from '../record/types'
import { wishArea } from '../wishlist/regions'

/** 지역 컬렉션 (PRD M-10, cn_collections·cn_collection_cafes) */
export interface CollectionCafe extends Pick<
  Cafe,
  'id' | 'name' | 'name_alias' | 'country' | 'city' | 'district' | 'address'
> {
  /** 방문 기록이 있거나, 가 보고 싶은 카페에서 '다녀왔어요'를 누른 곳 */
  visited: boolean
  wish: boolean
}

export interface Collection {
  id: string
  name: string
  cafes: CollectionCafe[]
}

export interface CollectionsData {
  collections: Collection[]
  cafes: CollectionCafe[]
}

// 매장을 담거나 빼거나 이름을 고치면 함께 새로 불러오도록 지도 매장 목록 아래에 둡니다
export const collectionsKey = [...mapKeys.places, 'collections'] as const

/** 한국 먼저, 같은 지역끼리 모아 이름순 */
export function sortCafes(cafes: CollectionCafe[]): CollectionCafe[] {
  return [...cafes].sort(
    (a, b) =>
      b.country.localeCompare(a.country) ||
      wishArea(a).localeCompare(wishArea(b), 'ko') ||
      a.name.localeCompare(b.name, 'ko'),
  )
}

/** 이름·별칭·지역으로 찾기. 낱말이 모두 들어 있으면 됩니다 ("서울 성수동" → 서울 성동구 성수동) */
export function searchCafes(cafes: CollectionCafe[], query: string): CollectionCafe[] {
  const words = query.split(/\s+/).map(normalizeQuery)
  return cafes.filter((c) => {
    const text = normalizeQuery([c.name, c.name_alias, wishArea(c)].filter(Boolean).join(' '))
    return words.every((w) => text.includes(w))
  })
}

/** 컬렉션(만든 순서)과 내 매장 모두 */
export function useCollections() {
  return useQuery({
    queryKey: collectionsKey,
    queryFn: async (): Promise<CollectionsData> => {
      const [collections, cafes] = await Promise.all([
        supabase
          .from('cn_collections')
          .select('id, name, items:cn_collection_cafes(cafe_id)')
          .order('created_at'),
        supabase
          .from('cn_cafes')
          .select(
            'id, name, name_alias, country, city, district, address, is_wishlist, wish_visited, visits:cn_visits(id)',
          ),
      ])
      if (collections.error) throw collections.error
      if (cafes.error) throw cafes.error
      const all = sortCafes(
        cafes.data.map(({ is_wishlist, wish_visited, visits, ...cafe }) => ({
          ...cafe,
          visited: visits.length > 0 || (is_wishlist && wish_visited),
          wish: is_wishlist,
        })),
      )
      return {
        collections: collections.data.map(({ items, ...c }) => {
          const ids = new Set(items.map((i) => i.cafe_id))
          return { ...c, cafes: all.filter((cafe) => ids.has(cafe.id)) }
        }),
        cafes: all,
      }
    },
  })
}

/** 새 컬렉션을 만들고 id를 돌려줍니다 */
export async function createCollection(name: string): Promise<string> {
  const { data, error } = await supabase
    .from('cn_collections')
    .insert({ name })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

export async function renameCollection(id: string, name: string): Promise<void> {
  const { error } = await supabase.from('cn_collections').update({ name }).eq('id', id)
  if (error) throw error
}

/** 담긴 매장 표시는 함께 지워지고(DB), 매장과 기록은 남습니다 */
export async function deleteCollection(id: string): Promise<void> {
  const { error } = await supabase.from('cn_collections').delete().eq('id', id)
  if (error) throw error
}

/** 매장을 담고 뺍니다. 이미 담겼거나 이미 빠진 매장이 있어도 괜찮아 다시 불러도 됩니다 */
export async function saveCollectionCafes(
  id: string,
  add: string[],
  remove: string[],
): Promise<void> {
  if (add.length > 0) {
    const { error } = await supabase.from('cn_collection_cafes').upsert(
      add.map((cafe_id) => ({ collection_id: id, cafe_id })),
      { onConflict: 'collection_id,cafe_id', ignoreDuplicates: true },
    )
    if (error) throw error
  }
  if (remove.length > 0) {
    const { error } = await supabase
      .from('cn_collection_cafes')
      .delete()
      .eq('collection_id', id)
      .in('cafe_id', remove)
    if (error) throw error
  }
}

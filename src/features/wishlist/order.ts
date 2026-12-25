import type { WishPatch } from '../map/api'
import type { MapPlace } from '../map/places'

/** 직접 정한 순서대로. 아직 정하지 않은 매장은 담은 순서대로 뒤에 */
export function sortWishes(places: MapPlace[]): MapPlace[] {
  return places
    .filter((p) => p.wish)
    .sort((a, b) => (a.wishOrder ?? Infinity) - (b.wishOrder ?? Infinity) || a.no - b.no || 0)
}

/**
 * 보이는 목록(shown)에서 한 매장을 옮긴 뒤의 전체 순서.
 * 지역 탭에서 옮기면 그 지역 매장끼리만 자리를 바꾸고, 다른 지역의 자리는 그대로입니다.
 */
export function moveWish(all: string[], shown: string[], from: number, to: number): string[] {
  const moved = [...shown]
  moved.splice(to, 0, ...moved.splice(from, 1))
  const inShown = new Set(shown)
  let next = 0
  return all.map((id) => (inShown.has(id) ? moved[next++] : id))
}

/** 저장할 값을 목록에 입힙니다 */
export function applyPatches(places: MapPlace[], patches: Map<string, WishPatch>): MapPlace[] {
  return places.map((p) => {
    const patch = patches.get(p.cafe.id)
    if (!patch) return p
    return {
      ...p,
      wishRating: patch.wish_rating === undefined ? p.wishRating : patch.wish_rating,
      wishVisited: patch.wish_visited ?? p.wishVisited,
      wishOrder: patch.wish_order ?? p.wishOrder,
    }
  })
}

/** 별점 입력: 0~5, 소수 한 자리. 비우면 null(지움), 잘못 적으면 undefined */
export function parseRating(text: string): number | null | undefined {
  const value = text.trim().replace(',', '.')
  if (!value) return null
  return /^([0-4](\.\d)?|5(\.0)?)$/.test(value) ? Number(value) : undefined
}

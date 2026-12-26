import { average, fromStored, type Stars } from '../../lib/score'
import type { Country, MapTab } from '../settings/api'
import type { Cafe } from '../record/types'

/** 좌표가 있는 매장 */
export type LocatedCafe = Cafe & { lat: number; lng: number }

/** 지도에 그리는 매장 하나: 다녀온 매장이거나 가 보고 싶은 매장 */
export interface MapPlace {
  cafe: LocatedCafe
  /** 가 보고 싶은 곳 (아직 방문 기록 없음) */
  wish: boolean
  visitCount: number
  /** 방문한 날과 기록한 시각 (여정선의 순서) */
  visits: { visited_at: string; created_at: string }[]
  lastVisitedAt: string | null
  /** 가장 최근에 마신 한 잔 (기록 보기) */
  latest: { id: string; name: string; stars: Stars } | null
  /** 이 매장에서 마신 모든 잔의 평균 점수 (PRD M-05). 기록이 없으면 null */
  avgStars: number | null
  /** 대표 사진의 작은 그림 경로: 사진이 있는 가장 최근 방문의 대표 사진 (PRD P-03) */
  coverThumb: string | null
  /** 나라별 첫 방문 순서 (브루 랩 번호 핀 01, 02…). 가 보고 싶은 곳은 따로 W1, W2… */
  no: number
  /** 가 보고 싶은 곳에 직접 적은 별점 (0~5), 다녀온 표시, 직접 정한 순서 */
  wishRating: number | null
  wishVisited: boolean
  wishOrder: number | null
}

export type CafeRow = Cafe & {
  is_wishlist: boolean
  wish_rating: number | null
  wish_visited: boolean
  wish_order: number | null
  created_at: string
  visits: {
    id: string
    visited_at: string
    created_at: string
    drinks: { id: string; name: string; overall: number; created_at: string }[]
    photos?: { thumb_path: string; is_cover: boolean; sort_order: number }[]
  }[]
}

const byDate = (a: { visited_at: string; created_at: string }, b: typeof a) =>
  a.visited_at.localeCompare(b.visited_at) || a.created_at.localeCompare(b.created_at)

/**
 * DB 행 → 지도 매장. 방문도 없고 가 보고 싶은 곳도 아닌 매장,
 * 좌표가 없는 매장(구글에서 없어진 장소)은 그리지 않습니다
 */
export function toMapPlaces(rows: CafeRow[]): MapPlace[] {
  const places = rows.flatMap((row): MapPlace[] => {
    const { is_wishlist, wish_rating, wish_visited, wish_order, visits, ...rest } = row
    const { created_at: _created, ...cafe } = rest
    void _created
    const sorted = [...(visits ?? [])].sort(byDate)
    if (sorted.length === 0 && !is_wishlist) return []
    if (cafe.lat === null || cafe.lng === null) return []
    const last = sorted.at(-1)
    const drink = last
      ? [...last.drinks].sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1)
      : undefined
    return [
      {
        cafe: { ...cafe, lat: cafe.lat, lng: cafe.lng, tags: cafe.tags ?? [] },
        wish: sorted.length === 0,
        visitCount: sorted.length,
        visits: sorted.map(({ visited_at, created_at }) => ({ visited_at, created_at })),
        lastVisitedAt: last?.visited_at ?? null,
        latest: drink ? { id: drink.id, name: drink.name, stars: fromStored(drink.overall) } : null,
        avgStars: average(sorted.flatMap((v) => v.drinks.map((d) => fromStored(d.overall)))),
        coverThumb: coverThumbOf(sorted),
        no: 0,
        wishRating: wish_rating,
        wishVisited: wish_visited,
        wishOrder: wish_order,
      },
    ]
  })
  // 번호: 나라별로 처음 방문한 순서, 가 보고 싶은 곳은 저장한 순서
  // 다녀온 매장은 첫 방문일, 가 보고 싶은 곳은 매장을 저장한 시각으로 줄 세웁니다
  const firstVisit = new Map(
    rows.map((r) => [r.id, [...(r.visits ?? [])].sort(byDate)[0]?.visited_at ?? r.created_at]),
  )
  const counters: Record<string, number> = {}
  const order = [...places].sort(
    (a, b) =>
      Number(a.wish) - Number(b.wish) ||
      firstVisit.get(a.cafe.id)!.localeCompare(firstVisit.get(b.cafe.id)!) ||
      a.cafe.id.localeCompare(b.cafe.id),
  )
  for (const p of order) {
    const key = p.wish ? 'wish' : p.cafe.country
    p.no = counters[key] = (counters[key] ?? 0) + 1
  }
  return places
}

/** 사진이 있는 가장 최근 방문의 대표 사진 (대표 → 순서) */
function coverThumbOf(sortedVisits: CafeRow['visits']): string | null {
  for (const v of [...sortedVisits].reverse()) {
    const photo = [...(v.photos ?? [])].sort(
      (a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order,
    )[0]
    if (photo) return photo.thumb_path
  }
  return null
}

/**
 * 커피 여정선 (PRD M-11): 방문한 순서대로 매장을 잇는 좌표.
 * 같은 매장을 이어서 여러 번 간 것은 한 점으로 보고, 두 점이 안 되면 그리지 않습니다.
 */
export function journeyPath(places: MapPlace[]): { lat: number; lng: number }[] {
  const stops = places
    .flatMap((p) => p.visits.map((v) => ({ ...v, cafe: p.cafe })))
    .sort(byDate)
    .filter((s, i, all) => i === 0 || all[i - 1].cafe.id !== s.cafe.id)
  return stops.length < 2 ? [] : stops.map(({ cafe }) => ({ lat: cafe.lat, lng: cafe.lng }))
}

/** 핀 크기 (PRD M-08): 방문 1회 / 2~3회 / 4회 이상 */
export function pinSize(visitCount: number): 1 | 2 | 3 {
  return visitCount >= 4 ? 3 : visitCount >= 2 ? 2 : 1
}

/** 핀 색의 진하기 (PRD M-08): 평균 4점 이상 / 3점 이상 / 그 아래 */
export function pinTone(avgStars: number | null): 'high' | 'mid' | 'low' {
  if (avgStars === null) return 'low'
  return avgStars >= 4 ? 'high' : avgStars >= 3 ? 'mid' : 'low'
}

/** 탭에 그리는 지도 서비스: 한국은 카카오맵, 일본·전체는 구글 지도 (PRD 7장) */
export function providerFor(tab: MapTab): 'kakao' | 'google' {
  return tab === 'kr' ? 'kakao' : 'google'
}

/**
 * 탭에 보이는 매장. 구글에서 찾은 매장은 카카오맵에 그리지 않습니다 (구글 약관, 구현 계획 M3-0).
 * showWish가 꺼져 있으면 가 보고 싶은 곳은 뺍니다.
 */
export function placesForTab(places: MapPlace[], tab: MapTab, showWish: boolean): MapPlace[] {
  return places.filter((p) => {
    if (p.wish && !showWish) return false
    if (tab === 'kr') return p.cafe.country === 'KR' && p.cafe.provider !== 'google'
    if (tab === 'jp') return p.cafe.country === 'JP'
    return true
  })
}

/** 처음 여는 탭: 지금 일본에 있으면 일본 탭, 아니면 마지막으로 본 탭, 없으면 기본 국가의 탭 (PRD 7.2) */
export function initialTab(
  lastMapTab: MapTab | null,
  defaultCountry: Country,
  here: Country | null,
): MapTab {
  if (here === 'JP') return 'jp'
  return lastMapTab ?? (defaultCountry === 'JP' ? 'jp' : 'kr')
}

/** 핀 번호 표시: 다녀온 매장 KR-01, 가 보고 싶은 곳 WISH-1 */
export function pinCode(place: MapPlace): string {
  return place.wish
    ? `WISH-${place.no}`
    : `${place.cafe.country}-${String(place.no).padStart(2, '0')}`
}

/** 이름표·화면 낭독용 지명: 서울 성수, 교토 */
export function placeArea(cafe: Pick<Cafe, 'city' | 'district'>): string {
  return [cafe.city, cafe.district].filter(Boolean).join(' ')
}

/** 지도에 보이는 매장 수 (머리말: 한국 4곳 · 일본 4곳). 가 보고 싶은 곳은 세지 않습니다 */
export function visitedCounts(places: MapPlace[]): { KR: number; JP: number } {
  const visited = places.filter((p) => !p.wish)
  return {
    KR: visited.filter((p) => p.cafe.country === 'KR').length,
    JP: visited.filter((p) => p.cafe.country === 'JP').length,
  }
}

/** 핀 하나의 화면 낭독용 이름 */
export function pinAriaLabel(p: MapPlace, label: string): string {
  const area = placeArea(p.cafe)
  const visits = p.wish ? '가 보고 싶은 곳' : `방문 ${p.visitCount}회`
  const score = p.avgStars === null ? null : `평균 ${p.avgStars.toFixed(1)}점`
  // 보이는 이름표 글자가 이름 앞에 오게 합니다 (WCAG 2.5.3): "소와레, 喫茶ソワレ, 교토 真町, 방문 1회"
  return [label, label === p.cafe.name ? null : p.cafe.name, area, visits, score]
    .filter(Boolean)
    .join(', ')
}

/** 핀 이름표: 브루 랩은 번호(KR-01), 그 밖에는 한국어 별칭이 있으면 별칭, 없으면 매장 이름 */
export function pinLabel(p: MapPlace, lab: boolean): string {
  return lab ? pinCode(p) : p.cafe.name_alias || p.cafe.name
}

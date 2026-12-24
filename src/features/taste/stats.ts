import { flavorGroupOf } from '../../content/flavors'
import { currencyFor } from '../../content/options'
import type { Cafe, DrinkRecord } from '../record/types'

/** 통계 (PRD A-04)와 향미 워드 클라우드 (A-03). 방문 수는 방문 단위라 한 방문의 여러 잔은 한 번만 셉니다 */

export interface MonthCount {
  /** YYYY-MM */
  key: string
  kr: number
  jp: number
}

export interface Spending {
  code: 'KRW' | 'JPY'
  total: number
  /** 가격을 적은 잔 수 */
  drinks: number
}

function visitsOf(records: DrinkRecord[]): DrinkRecord[] {
  return [...new Map(records.map((r) => [r.visitId, r])).values()]
}

/** 이번 달까지 최근 months달의 나라별 방문 수 (방문이 없는 달도 0으로 넣음, 최근 달 먼저) */
export function monthlyVisits(
  records: DrinkRecord[],
  today = new Date(),
  months = 12,
): MonthCount[] {
  const visits = visitsOf(records)
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const mine = visits.filter((v) => v.visitedAt.startsWith(key))
    const jp = mine.filter((v) => v.cafe.country === 'JP').length
    return { key, kr: mine.length - jp, jp }
  })
}

/** 전체 기간의 나라별 방문 수 */
export function countryVisits(records: DrinkRecord[]): { kr: number; jp: number } {
  const visits = visitsOf(records)
  const jp = visits.filter((v) => v.cafe.country === 'JP').length
  return { kr: visits.length - jp, jp }
}

/** 음료 지출: 원과 엔을 섞지 않고 따로 더합니다. 통화가 비어 있으면 매장 나라의 통화로 봅니다 */
export function spending(records: DrinkRecord[]): Spending[] {
  return (['KRW', 'JPY'] as const).flatMap((code) => {
    const priced = records.filter(
      (r) => r.price !== null && (r.currency ?? currencyFor(r.cafe.country).code) === code,
    )
    if (priced.length === 0) return []
    return [{ code, total: priced.reduce((sum, r) => sum + r.price!, 0), drinks: priced.length }]
  })
}

/** 많이 간 매장: 방문 수가 많은 순, 같으면 최근에 간 순 */
export function topCafes(records: DrinkRecord[], limit = 5): { cafe: Cafe; visits: number }[] {
  const byCafe = new Map<string, { cafe: Cafe; visits: number; last: string }>()
  for (const v of visitsOf(records)) {
    const entry = byCafe.get(v.cafe.id) ?? { cafe: v.cafe, visits: 0, last: '' }
    entry.visits += 1
    if (v.visitedAt > entry.last) entry.last = v.visitedAt
    byCafe.set(v.cafe.id, entry)
  }
  return [...byCafe.values()]
    .sort((a, b) => b.visits - a.visits || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map(({ cafe, visits }) => ({ cafe, visits }))
}

export interface CloudTag {
  /** 저장된 태그 (꽃 · 자스민) */
  tag: string
  /** 보여 줄 글자 (자스민) */
  label: string
  count: number
  /** 글자 크기 단계 1(작음)~5(큼) */
  size: number
}

/** 향미 워드 클라우드: 자주 고른 세부 향미일수록 큰 글자 */
export function flavorCloud(records: DrinkRecord[], limit = 30): CloudTag[] {
  const counts = new Map<string, number>()
  for (const r of records)
    for (const tag of new Set(r.flavorTags)) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  const top = [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'ko'))
    .slice(0, limit)
  const max = top[0]?.[1] ?? 1
  const min = top.at(-1)?.[1] ?? 1
  return top.map(([tag, count]) => ({
    tag,
    label: flavorGroupOf(tag) ? tag.slice(tag.indexOf(' · ') + 3) : tag,
    count,
    // 모두 같은 횟수면 가운데 크기
    size: max === min ? 3 : 1 + Math.round(((count - min) / (max - min)) * 4),
  }))
}

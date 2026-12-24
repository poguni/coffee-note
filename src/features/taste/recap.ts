import { average } from '../../lib/score'
import type { Cafe, DrinkRecord } from '../record/types'
import { countryVisits, spending, type Spending } from './stats'
import { type RankItem, tasteSummary } from './taste'

export interface RecapCity {
  label: string
  country: 'KR' | 'JP'
  visits: number
  cafes: number
}

export interface Recap {
  year: number
  drinks: number
  cafes: number
  avgStars: number | null
  visits: { kr: number; jp: number }
  /** 점수가 높은 잔 3개까지. 첫 번째가 올해의 커피 */
  topDrinks: DrinkRecord[]
  /** 올해의 카페: 가장 자주 간 매장 */
  topCafe: { cafe: Cafe; visits: number; avgStars: number | null }
  /** 자주 고른 향미 (큰 범주) */
  flavors: RankItem[]
  cities: RecapCity[]
  spent: Spending[]
}

const yearOf = (r: DrinkRecord) => Number(r.visitedAt.slice(0, 4))

/** 기록이 있는 해 (최근 해 먼저) */
export function recapYears(records: DrinkRecord[]): number[] {
  return [...new Set(records.map(yearOf))].sort((a, b) => b - a)
}

const visitCount = (records: DrinkRecord[]) => new Set(records.map((r) => r.visitId)).size

function groupBy(records: DrinkRecord[], keyOf: (r: DrinkRecord) => string): DrinkRecord[][] {
  const groups = new Map<string, DrinkRecord[]>()
  for (const r of records) groups.set(keyOf(r), [...(groups.get(keyOf(r)) ?? []), r])
  return [...groups.values()]
}

const lastDate = (records: DrinkRecord[]) =>
  records.reduce((last, r) => (r.visitedAt > last ? r.visitedAt : last), '')

const cityLabel = ({ city, district, country }: Cafe) =>
  city ?? district ?? (country === 'JP' ? '일본 그 밖의 곳' : '한국 그 밖의 곳')

/** 연말 결산 (PRD A-05). 그 해의 기록이 없으면 null */
export function yearRecap(all: DrinkRecord[], year: number): Recap | null {
  const records = all.filter((r) => yearOf(r) === year)
  if (records.length === 0) return null

  // 점수가 같으면 다시 주문하고 싶은 잔, 그다음 최근에 마신 잔
  const topDrinks = [...records]
    .sort(
      (a, b) =>
        b.stars - a.stars ||
        Number(b.reorder === 'yes') - Number(a.reorder === 'yes') ||
        b.visitedAt.localeCompare(a.visitedAt),
    )
    .slice(0, 3)

  // 방문 수가 같으면 평균 점수가 높은 곳, 그다음 최근에 간 곳
  const [topCafe] = groupBy(records, (r) => r.cafe.id)
    .map((rows) => ({
      cafe: rows[0].cafe,
      visits: visitCount(rows),
      avgStars: average(rows.map((r) => r.stars)),
      last: lastDate(rows),
    }))
    .sort(
      (a, b) =>
        b.visits - a.visits ||
        (b.avgStars ?? 0) - (a.avgStars ?? 0) ||
        b.last.localeCompare(a.last),
    )

  const cities = groupBy(records, (r) => `${r.cafe.country} ${cityLabel(r.cafe)}`)
    .map((rows): RecapCity => ({
      label: cityLabel(rows[0].cafe),
      country: rows[0].cafe.country === 'JP' ? 'JP' : 'KR',
      visits: visitCount(rows),
      cafes: new Set(rows.map((r) => r.cafe.id)).size,
    }))
    .sort((a, b) => b.visits - a.visits || a.label.localeCompare(b.label, 'ko'))

  const summary = tasteSummary(records, 3)
  return {
    year,
    drinks: summary.drinks,
    cafes: summary.cafes,
    avgStars: summary.avgStars,
    visits: countryVisits(records),
    topDrinks,
    topCafe: { cafe: topCafe.cafe, visits: topCafe.visits, avgStars: topCafe.avgStars },
    flavors: summary.flavors,
    cities,
    spent: spending(records),
  }
}

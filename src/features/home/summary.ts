import type { DrinkRecord } from '../record/types'
import { tasteSummary } from '../taste/taste'

/** 홈 요약 4칸 (구현 계획 4-4, 보완 사항 8): 이번 달 방문 · 기록한 잔 · 한국·일본 · 자주 고른 향미 */
export interface HomeSummary {
  thisMonth: number
  lastMonth: number
  drinks: number
  detailed: number
  /** 방문한 도시 수와 매장 수 */
  kr: { cities: number; cafes: number }
  jp: { cities: number; cafes: number }
  /** 가장 많이 고른 향미(큰 범주, 직접 적은 태그는 그대로)와 고른 횟수 */
  topFlavor: { label: string; count: number } | null
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

/** 방문 수는 방문 단위(한 방문의 여러 잔은 한 번), 달은 기기 시간 기준 */
export function homeSummary(records: DrinkRecord[], today = new Date()): HomeSummary {
  const now = monthKey(today)
  const before = monthKey(new Date(today.getFullYear(), today.getMonth() - 1, 1))
  const visitsIn = (key: string) =>
    new Set(records.filter((r) => r.visitedAt.startsWith(key)).map((r) => r.visitId)).size

  const country = (code: string) => {
    const mine = records.filter((r) => r.cafe.country === code)
    return {
      cities: new Set(mine.flatMap((r) => (r.cafe.city ? [r.cafe.city] : []))).size,
      cafes: new Set(mine.map((r) => r.cafe.id)).size,
    }
  }

  // 자주 고른 향미는 내 취향 순위의 1위와 같습니다 (같은 세는 법·같은 순서)
  const top = tasteSummary(records, 1).flavors[0]
  const topFlavor = top ? { label: top.label, count: top.count } : null

  return {
    thisMonth: visitsIn(now),
    lastMonth: visitsIn(before),
    drinks: records.length,
    detailed: records.filter((r) => r.isDetailed).length,
    kr: country('KR'),
    jp: country('JP'),
    topFlavor,
  }
}

/** "지난달보다 2번 많아요" / "지난달과 같아요" / "지난달보다 1번 적어요" */
export function monthDiffText(thisMonth: number, lastMonth: number): string {
  const diff = thisMonth - lastMonth
  if (diff === 0) return '지난달과 같아요'
  return diff > 0 ? `지난달보다 ${diff}번 많아요` : `지난달보다 ${-diff}번 적어요`
}

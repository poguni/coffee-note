import { flavorGroupOf } from '../../content/flavors'
import { PROCESSES } from '../../content/options'
import { average } from '../../lib/score'
import type { DrinkRecord } from '../record/types'

export interface RankItem {
  label: string
  count: number
  /** 그 항목이 있는 잔의 평균 점수 */
  avgStars: number | null
}

/** 많이 고른 순, 같으면 평균 점수가 높은 순, 그다음 이름 순 */
function rank(map: Map<string, number[]>, limit: number): RankItem[] {
  return [...map]
    .map(([label, stars]) => ({ label, count: stars.length, avgStars: average(stars) }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (b.avgStars ?? 0) - (a.avgStars ?? 0) ||
        a.label.localeCompare(b.label, 'ko'),
    )
    .slice(0, limit)
}

function push(map: Map<string, number[]>, key: string, stars: number) {
  map.set(key, [...(map.get(key) ?? []), stars])
}

/** 내 취향 1차 (구현 계획 4-5): 요약 수치와 자주 고른 향미·가공 방식 순위. M6에서 넓힙니다 */
export function tasteSummary(records: DrinkRecord[], limit = 5) {
  const flavors = new Map<string, number[]>()
  const processes = new Map<string, number[]>()
  for (const r of records) {
    // 한 잔에서 같은 범주를 여러 번 골라도 그 범주는 한 번만 셉니다
    const labels = new Set(r.flavorTags.map((t) => flavorGroupOf(t)?.label ?? t))
    for (const label of labels) push(flavors, label, r.stars)
    const process = PROCESSES.find((p) => p.id === r.bean?.process)
    if (process) push(processes, process.label, r.stars)
  }
  return {
    drinks: records.length,
    cafes: new Set(records.map((r) => r.cafe.id)).size,
    avgStars: average(records.map((r) => r.stars)),
    detailed: records.filter((r) => r.isDetailed).length,
    flavors: rank(flavors, limit),
    processes: rank(processes, limit),
  }
}

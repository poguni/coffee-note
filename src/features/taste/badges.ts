import { flavorGroupOf } from '../../content/flavors'
import { PROCESSES } from '../../content/options'
import type { DrinkRecord } from '../record/types'

export interface Badge {
  /** 배지를 받는 수 */
  goal: number
  /** 받은 날 (그 수를 채운 방문일). 아직이면 null */
  earnedAt: string | null
}

export interface BadgeGroup {
  id: string
  label: string
  /** 세는 단위 (잔, 곳, 개국 …) */
  unit: string
  /** 무엇을 세는지 */
  hint: string
  count: number
  badges: Badge[]
}

interface BadgeRule extends Omit<BadgeGroup, 'count' | 'badges'> {
  goals: number[]
  /** 이 잔이 모은 것. 같은 값은 한 번만 셉니다 */
  collect: (r: DrinkRecord) => string[]
}

const cafeIn = (country: string) => (r: DrinkRecord) =>
  r.cafe.country === country ? [r.cafe.id] : []

const RULES: BadgeRule[] = [
  {
    id: 'drinks',
    label: '기록한 잔',
    unit: '잔',
    hint: '기록을 남긴 모든 잔을 세어요.',
    goals: [10, 50, 100],
    collect: (r) => [r.id],
  },
  {
    id: 'kr-cafes',
    label: '한국 카페',
    unit: '곳',
    hint: '같은 매장은 여러 번 가도 한 곳이에요.',
    goals: [5, 10, 30],
    collect: cafeIn('KR'),
  },
  {
    id: 'jp-cafes',
    label: '일본 카페',
    unit: '곳',
    hint: '같은 매장은 여러 번 가도 한 곳이에요.',
    goals: [5, 10, 30],
    collect: cafeIn('JP'),
  },
  {
    id: 'cities',
    label: '다녀온 도시',
    unit: '곳',
    hint: '한국과 일본의 도시를 함께 세어요.',
    goals: [3, 5, 10],
    collect: (r) => (r.cafe.city ? [`${r.cafe.country} ${r.cafe.city}`] : []),
  },
  {
    id: 'origins',
    label: '원두 산지',
    unit: '개국',
    hint: '자세한 기록에 적은 원두의 산지 국가를 세어요.',
    goals: [3, 5, 10],
    // 블렌드에 "에티오피아, 콜롬비아"처럼 적은 산지는 나라마다 따로
    collect: (r) => (r.bean?.origin_country ?? '').split(/[,、，/·+&]/).map((s) => s.trim()),
  },
  {
    id: 'processes',
    label: '가공 방식',
    unit: '가지',
    hint: '워시드, 내추럴, 허니, 무산소 발효, 인퓨즈드를 세어요.',
    goals: [3, 5],
    collect: (r) =>
      PROCESSES.filter((p) => p.id === r.bean?.process && p.id !== 'other').map((p) => p.id),
  },
  {
    id: 'flavors',
    label: '찾은 향미',
    unit: '가지',
    hint: '꽃, 베리 같은 향미 범주 12가지를 세어요.',
    goals: [4, 8, 12],
    collect: (r) => r.flavorTags.flatMap((t) => flavorGroupOf(t)?.id ?? []),
  },
]

/** 수집 배지 (PRD A-07). 저장하지 않고 기록에서 바로 세므로, 기록을 고치거나 지우면 함께 바뀝니다 */
export function badgeGroups(records: DrinkRecord[]): BadgeGroup[] {
  const byDate = [...records].sort((a, b) => a.visitedAt.localeCompare(b.visitedAt))
  return RULES.map(({ goals, collect, ...group }) => {
    // 새로 모은 것마다 처음 만난 날: n번째 날이 n개를 채운 날
    const first = new Map<string, string>()
    for (const r of byDate)
      for (const value of collect(r)) if (value && !first.has(value)) first.set(value, r.visitedAt)
    const dates = [...first.values()]
    return {
      ...group,
      count: dates.length,
      badges: goals.map((goal) => ({ goal, earnedAt: dates[goal - 1] ?? null })),
    }
  })
}

export function badgeTotals(groups: BadgeGroup[]) {
  const badges = groups.flatMap((g) => g.badges)
  return { earned: badges.filter((b) => b.earnedAt).length, all: badges.length }
}

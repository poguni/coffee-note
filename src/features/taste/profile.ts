import { flavorGroupOf } from '../../content/flavors'
import { PROCESSES, ROAST_LEVELS } from '../../content/options'
import { average } from '../../lib/score'
import type { DrinkRecord } from '../record/types'

/** 높은 점수의 기준: 좋았어요(4점) 이상 */
export const LIKED_STARS = 4
/** 취향을 말하려면 필요한, 원두나 향미를 적은 높은 점수의 잔 수 */
export const MIN_LIKED = 3
/** 한 항목이 공통점이 되려면 필요한 높은 점수의 잔 수 */
const MIN_COMMON = 2
/** 좋아한다고 말하려면 필요한 그 특징의 평균 점수 */
const MIN_AVERAGE = 3.5

export type TraitKind = 'origin' | 'process' | 'roast' | 'flavor'

/** 높은 점수를 준 커피의 공통점 하나 */
export interface Trait {
  kind: TraitKind
  label: string
  /** 이 특징이 있는 높은 점수의 잔 */
  liked: number
  /** 이 항목(산지 등)을 적은 높은 점수의 잔 */
  of: number
  /** 이 특징이 있는 모든 잔의 평균 점수 */
  avgStars: number
}

export interface TasteProfile {
  /** 원두나 향미를 적은 높은 점수의 잔 수 */
  liked: number
  /** 위 잔이 충분하지 않으면 비어 있음 */
  traits: Trait[]
}

const VALUES: Record<TraitKind, (r: DrinkRecord) => string[]> = {
  origin: (r) => [r.bean?.origin_country?.trim() ?? ''],
  // "기타"는 취향으로 말할 수 없어 뺍니다
  process: (r) => [
    PROCESSES.find((p) => p.id === r.bean?.process && p.id !== 'other')?.label ?? '',
  ],
  roast: (r) => [ROAST_LEVELS.find((l) => l.id === r.bean?.roast_level)?.label ?? ''],
  flavor: (r) => r.flavorTags.map((t) => flavorGroupOf(t)?.label ?? t),
}
/** 견줄 때 쓰는 반올림하지 않은 평균 */
const mean = (rows: { stars: number }[]) =>
  rows.length === 0 ? 0 : rows.reduce((sum, r) => sum + r.stars, 0) / rows.length

const LIMIT: Record<TraitKind, number> = { origin: 1, process: 1, roast: 1, flavor: 2 }

/**
 * 내 취향 프로필 (PRD A-02): 높은 점수를 준 커피의 공통 산지·가공 방식·로스팅·향미.
 * 많이 마셔서 자주 나온 것과 좋아하는 것을 구분하려고, 그 특징이 있는 잔의 평균이
 * 3.5점보다 낮거나 그 항목을 적은 모든 잔의 평균보다 낮으면 뺍니다.
 */
export function tasteProfile(records: DrinkRecord[]): TasteProfile {
  const kinds = Object.keys(VALUES) as TraitKind[]
  // 한 잔에서 같은 범주를 여러 번 골라도 한 번만 셉니다
  const rows = records.map((r) => ({
    stars: r.stars,
    values: Object.fromEntries(
      kinds.map((k) => [k, [...new Set(VALUES[k](r).filter(Boolean))]]),
    ) as Record<TraitKind, string[]>,
  }))
  const liked = rows.filter(
    (r) => r.stars >= LIKED_STARS && kinds.some((k) => r.values[k].length > 0),
  ).length
  if (liked < MIN_LIKED) return { liked, traits: [] }

  const traits = kinds.flatMap((kind) => {
    const known = rows.filter((r) => r.values[kind].length > 0)
    const base = mean(known)
    const of = known.filter((r) => r.stars >= LIKED_STARS).length
    return [...new Set(known.flatMap((r) => r.values[kind]))]
      .map((label) => {
        const mine = known.filter((r) => r.values[kind].includes(label))
        return {
          mean: mean(mine),
          kind,
          label,
          liked: mine.filter((r) => r.stars >= LIKED_STARS).length,
          of,
          avgStars: average(mine.map((r) => r.stars)) ?? 0,
        }
      })
      .filter((t) => t.liked >= MIN_COMMON && t.mean >= Math.max(MIN_AVERAGE, base))
      .sort((a, b) => b.liked - a.liked || b.mean - a.mean || a.label.localeCompare(b.label, 'ko'))
      .slice(0, LIMIT[kind])
      .map(({ mean: _mean, ...trait }): Trait => {
        void _mean
        return trait
      })
  })
  return { liked, traits }
}

/** 한 문장 요약: "에티오피아, 워시드, 라이트 로스팅 커피와 꽃, 시트러스 향미를 좋아해요." */
export function profileSentence(traits: Trait[]): string | null {
  const beans = traits
    .filter((t) => t.kind !== 'flavor')
    .map((t) => (t.kind === 'roast' ? `${t.label} 로스팅` : t.label))
  const flavors = traits.filter((t) => t.kind === 'flavor').map((t) => t.label)
  const coffee = beans.length > 0 ? `${beans.join(', ')} 커피` : ''
  const flavor = flavors.length > 0 ? `${flavors.join(', ')} 향미` : ''
  if (coffee && flavor) return `${coffee}와 ${flavor}를 좋아해요.`
  if (coffee || flavor) return `${coffee || flavor}를 좋아해요.`
  return null
}

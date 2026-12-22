import { DRINK_TYPE_LABEL, type DrinkType } from '../../content/drinks'
import { flavorGroupOf, FLAVOR_GROUPS } from '../../content/flavors'
import { normalizeQuery } from '../../content/glossary'
import { PROCESSES } from '../../content/options'
import type { DrinkRecord } from '../record/types'

/**
 * 전체 기록의 검색·필터 (PRD L-02·L-03, 구현 계획 4-1·4-2).
 * 고른 값은 주소(?q=&country=…)에 남겨, 새로 고치거나 링크를 공유해도 같은 결과가 나옵니다.
 */
export interface RecordFilters {
  /** 매장명·별칭·음료명·원두명·로스터리·감상·방문 메모 */
  q: string
  country: 'KR' | 'JP' | null
  type: DrinkType | null
  /** 가공 방식 id (washed …) */
  process: string | null
  /** 산지 (원두 정보에 적은 나라 이름 그대로) */
  origin: string | null
  /** 향미: 큰 범주 이름(꽃, 과일 …)이면 그 범주의 태그 모두, 아니면 직접 적은 태그 그대로 */
  flavor: string | null
  /** 이 점수 이상 (0.5~5) */
  min: number | null
  /** 방문일 범위 (YYYY-MM-DD, 양 끝 포함) */
  from: string | null
  to: string | null
}

export const EMPTY_FILTERS: RecordFilters = {
  q: '',
  country: null,
  type: null,
  process: null,
  origin: null,
  flavor: null,
  min: null,
  from: null,
  to: null,
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const text = (v: string | null) => (v && v.trim() ? v.trim() : null)

/** 주소 → 필터. 모르는 값은 버립니다 */
export function parseFilters(params: URLSearchParams): RecordFilters {
  const country = params.get('country')
  const type = params.get('type')
  const min = Number(params.get('min'))
  const from = params.get('from')
  const to = params.get('to')
  return {
    q: params.get('q') ?? '',
    country: country === 'KR' || country === 'JP' ? country : null,
    type: type && Object.hasOwn(DRINK_TYPE_LABEL, type) ? (type as DrinkType) : null,
    process: text(params.get('process')),
    origin: text(params.get('origin')),
    flavor: text(params.get('flavor')),
    min: min >= 0.5 && min <= 5 ? min : null,
    from: from && DATE.test(from) ? from : null,
    to: to && DATE.test(to) ? to : null,
  }
}

/** 필터 → 주소. 빈 값은 남기지 않습니다 */
export function filtersToParams(f: RecordFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (f.q.trim()) params.set('q', f.q)
  for (const key of ['country', 'type', 'process', 'origin', 'flavor', 'from', 'to'] as const) {
    const v = f[key]
    if (v) params.set(key, v)
  }
  if (f.min) params.set('min', String(f.min))
  return params
}

/** 검색 대상 칸들 (소문자·가타카나→히라가나로 맞춘 것). 칸마다 따로 맞춰, 두 칸에 걸친 글자로는 찾지 않습니다 */
function fields(r: DrinkRecord): string[] {
  return [
    r.cafe.name,
    r.cafe.name_alias,
    r.name,
    r.bean?.name,
    r.bean?.roaster,
    r.note,
    r.visit.memo,
  ]
    .filter((v): v is string => Boolean(v))
    .map(normalizeQuery)
}

/** 큰 범주 이름이면 그 범주의 태그(그 이름 그대로 적은 태그 포함), 아니면 적은 태그 그대로 */
function matchesFlavor(tags: string[], flavor: string): boolean {
  const group = FLAVOR_GROUPS.find((g) => g.label === flavor)
  return tags.some((t) => t === flavor || (group !== undefined && flavorGroupOf(t) === group))
}

export function matchesRecord(r: DrinkRecord, f: RecordFilters): boolean {
  const q = normalizeQuery(f.q)
  if (q && !fields(r).some((v) => v.includes(q))) return false
  if (f.country && r.cafe.country !== f.country) return false
  if (f.type && r.drinkType !== f.type) return false
  if (f.process && r.bean?.process !== f.process) return false
  if (f.origin && r.bean?.origin_country !== f.origin) return false
  if (f.flavor && !matchesFlavor(r.flavorTags, f.flavor)) return false
  if (f.min && r.stars < f.min) return false
  if (f.from && r.visitedAt < f.from) return false
  if (f.to && r.visitedAt > f.to) return false
  return true
}

export function filterRecords(records: DrinkRecord[], f: RecordFilters): DrinkRecord[] {
  return records.filter((r) => matchesRecord(r, f))
}

/** 걸려 있는 필터 수 (검색어 제외) */
export function activeFilterCount(f: RecordFilters): number {
  return (['country', 'type', 'process', 'origin', 'flavor', 'min', 'from', 'to'] as const).filter(
    (k) => f[k] !== null,
  ).length
}

/** 고를 수 있는 값: 내 기록에 실제로 있는 가공 방식·산지·향미만 */
export function filterOptions(records: DrinkRecord[]) {
  const processes = new Set(records.flatMap((r) => (r.bean?.process ? [r.bean.process] : [])))
  const origins = new Set(
    records.flatMap((r) => (r.bean?.origin_country ? [r.bean.origin_country] : [])),
  )
  const groups = new Set<string>()
  const custom = new Set<string>()
  for (const tag of records.flatMap((r) => r.flavorTags)) {
    const g = flavorGroupOf(tag)
    if (g) groups.add(g.label)
    else custom.add(tag)
  }
  // 범주 이름과 같게 직접 적은 태그는 범주 하나로 고릅니다 (범주 필터가 그 태그도 찾음)
  for (const g of FLAVOR_GROUPS) {
    if (custom.delete(g.label)) groups.add(g.label)
  }
  return {
    processes: PROCESSES.filter((p) => processes.has(p.id)),
    origins: [...origins].sort((a, b) => a.localeCompare(b, 'ko')),
    flavors: [
      ...FLAVOR_GROUPS.filter((g) => groups.has(g.label)).map((g) => g.label),
      ...[...custom].sort((a, b) => a.localeCompare(b, 'ko')),
    ],
  }
}

/** 타임라인 묶음: 방문한 달(YYYY년 M월)마다. 기록은 이미 최신순입니다 */
export function groupByMonth(
  records: DrinkRecord[],
): { key: string; label: string; records: DrinkRecord[] }[] {
  const groups: { key: string; label: string; records: DrinkRecord[] }[] = []
  for (const r of records) {
    const key = r.visitedAt.slice(0, 7)
    let g = groups.at(-1)
    if (!g || g.key !== key) {
      const [y, m] = key.split('-').map(Number)
      g = { key, label: `${y}년 ${m}월`, records: [] }
      groups.push(g)
    }
    g.records.push(r)
  }
  return groups
}

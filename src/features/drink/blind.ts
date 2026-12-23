import { FLAVOR_GROUPS, flavorGroupOf, flavorTag, type FlavorGroup } from '../../content/flavors'
import { normalizeQuery } from '../../content/glossary'

/** 같은 뜻으로 자주 적는 말 → 향미 목록의 말 */
const ALIASES: [string, string][] = [
  ['카라멜', '캐러멜'],
  ['쟈스민', '자스민'],
  ['초콜렛', '초콜릿'],
  ['플럼', '자두'],
  ['피치', '복숭아'],
  ['스트로베리', '딸기'],
  ['브라운슈가', '흑설탕'],
  ['계피', '시나몬'],
  ['베르가못', '시트러스'],
  ['귤', '시트러스'],
]
/** 다른 낱말 속에 흔히 들어가는 한 글자 (배럴, 풀바디, 플럼): 따로 적었을 때만 같은 말로 봅니다 */
const WHOLE_WORD = new Set(['배', '풀', '럼'])

interface Meaning {
  raw: string
  tags: Set<string>
  groups: Set<FlavorGroup>
}

/** 자유롭게 적은 말("오렌지 껍질")에서 향미 목록의 태그와 범주를 찾습니다 */
function meaningOf(text: string): Meaning {
  const stored = flavorGroupOf(text)
  if (stored) return { raw: text, tags: new Set([text]), groups: new Set([stored]) }
  const words = text.split(/[\s·,/]+/)
  let joined = normalizeQuery(text)
  for (const [from, to] of ALIASES) joined = joined.replace(from, to)
  const has = (name: string) =>
    WHOLE_WORD.has(name) ? words.includes(name) : joined.includes(normalizeQuery(name))

  const tags = new Set<string>()
  const groups = new Set<FlavorGroup>()
  for (const g of FLAVOR_GROUPS)
    for (const t of g.tags)
      if (has(t)) {
        tags.add(flavorTag(g, t))
        groups.add(g)
      }
  // 세부 향미가 없으면 "베리", "초콜릿"처럼 큰 범주만 적은 말로 봅니다
  if (!tags.size) for (const g of FLAVOR_GROUPS) if (g.label.split('·').some(has)) groups.add(g)
  return { raw: normalizeQuery(text), tags, groups }
}

const overlaps = <T>(a: Set<T>, b: Set<T>) => [...a].some((x) => b.has(x))

/** exact: 같은 향미, near: 같은 계열, none: 못 느낌 */
export type MatchLevel = 'exact' | 'near' | 'none'

/** 블라인드로 고른 향미와 로스터 컵 노트 비교 (PRD E-07) */
export function compareBlind(blindTags: string[], roasterNotes: string[]) {
  const felt = blindTags.map(meaningOf)
  const notes = roasterNotes.map((note) => {
    const m = meaningOf(note)
    const level: MatchLevel = felt.some((f) => f.raw === m.raw || overlaps(f.tags, m.tags))
      ? 'exact'
      : felt.some((f) => overlaps(f.groups, m.groups))
        ? 'near'
        : 'none'
    return { note, level }
  })
  const count = (l: MatchLevel) => notes.filter((n) => n.level === l).length
  return { notes, exact: count('exact'), near: count('near') }
}

/** 비교 결과 한 줄 */
export function blindSummary(r: ReturnType<typeof compareBlind>): string {
  const total = `컵 노트 ${r.notes.length}개 중`
  if (r.exact && r.near) return `${total} ${r.exact}개가 같고, ${r.near}개는 같은 계열이에요.`
  if (r.exact) return `${total} ${r.exact}개가 같아요.`
  if (r.near) return `${total} ${r.near}개가 같은 계열이에요.`
  return '이번에는 컵 노트와 다르게 느꼈어요. 내가 느낀 맛도 정답이에요.'
}

import { flavorGroupOf } from '../../content/flavors'
import { PROCESSES, ROAST_LEVELS } from '../../content/options'
import { INTENSITY_KEYS } from '../../content/evalItems'
import { average } from '../../lib/score'
import type { DrinkRecord } from '../record/types'

const starsOf = (records: DrinkRecord[]) => average(records.map((r) => r.stars))!.toFixed(1)

/** "워시드 7잔, 평균 4.3점이에요." */
function countLine(label: string, records: DrinkRecord[]): string | null {
  return records.length ? `${label} ${records.length}잔, 평균 ${starsOf(records)}점이에요.` : null
}

/** 값마다 묶어 많은 순으로 (한 잔에 여러 값이 있으면 각각) */
function groupBy(
  records: DrinkRecord[],
  valuesOf: (r: DrinkRecord) => (string | null | undefined)[],
) {
  const map = new Map<string, DrinkRecord[]>()
  for (const r of records)
    for (const v of new Set(valuesOf(r))) if (v) map.set(v, [...(map.get(v) ?? []), r])
  return [...map].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'ko'))
}

/** "가장 많이 기록한 산지: 에티오피아 (5잔, 평균 4.2점)" */
function topLine(what: string, groups: [string, DrinkRecord[]][]): string | null {
  const top = groups[0]
  return top
    ? `가장 많이 기록한 ${what}: ${top[0]} (${top[1].length}잔, 평균 ${starsOf(top[1])}점)`
    : null
}

/** 단계가 있는 평가: 내 평균 단계와, 약한 쪽·강한 쪽 중 어느 커피에 높은 점수를 줬는지 */
function levelLine(records: DrinkRecord[], valueOf: (r: DrinkRecord) => number | undefined) {
  const rated = records.filter((r) => valueOf(r) !== undefined)
  if (!rated.length) return null
  const mean = rated.reduce((sum, r) => sum + valueOf(r)!, 0) / rated.length
  const line = `${rated.length}잔에 매긴 내 평균은 ${mean.toFixed(1)}단계예요.`
  const low = rated.filter((r) => valueOf(r)! <= 2)
  const high = rated.filter((r) => valueOf(r)! >= 4)
  // 한두 잔으로 취향을 말하지 않도록, 양쪽에 2잔 이상 있고 차이가 뚜렷할 때만 덧붙입니다
  if (low.length < 2 || high.length < 2) return line
  const [l, h] = [Number(starsOf(low)), Number(starsOf(high))]
  if (Math.round(Math.abs(l - h) * 10) < 3) return line
  const [name, better, worse] = l > h ? ['1~2단계', l, h] : ['4~5단계', h, l]
  return `${line} ${name}로 느낀 커피에 더 높은 점수를 줬어요 (평균 ${better.toFixed(1)}점, 반대쪽은 ${worse.toFixed(1)}점).`
}

function processLine(id: string, records: DrinkRecord[]): string | null {
  const label = PROCESSES.find((p) => p.id === id)!.label
  const groups = groupBy(records, (r) => [r.bean?.process]).filter(([p]) => p !== 'other')
  const mine = groups.find(([p]) => p === id)?.[1] ?? []
  const line = countLine(label, mine)
  // 2잔 이상 마신 가공 방식이 둘 이상일 때만 견줍니다
  const enough = groups.filter(([, r]) => r.length >= 2)
  const best =
    mine.length >= 2 &&
    enough.length >= 2 &&
    enough.every(([p, r]) => p === id || Number(starsOf(r)) < Number(starsOf(mine)))
  return line && best ? `${line} 지금까지 가장 높게 평가한 가공 방식이에요.` : line
}

const brew = (label: string, method: string) => (all: DrinkRecord[]) =>
  countLine(
    label,
    all.filter((r) => r.brewMethod === method),
  )
const quality = (label: string, value: string) => (all: DrinkRecord[]) =>
  countLine(
    label,
    all.filter((r) => r.qualities.includes(value)),
  )
const cafeTag = (label: string, tag: string) => (all: DrinkRecord[]) =>
  countLine(
    label,
    all.filter((r) => r.cafe.tags.includes(tag)),
  )
const labelOf = (list: { id: string; label: string }[], id?: string | null) =>
  list.find((x) => x.id === id && id !== 'other')?.label

const NOTES: Record<string, (records: DrinkRecord[]) => string | null> = {
  ...Object.fromEntries(
    INTENSITY_KEYS.map((k) => [
      k,
      (all: DrinkRecord[]) => levelLine(all, (r) => r.intensity[k] ?? r.typeScores[k]),
    ]),
  ),
  microfoam: (all) => levelLine(all, (r) => r.typeScores.foam),
  flavor: (all) =>
    topLine(
      '향미',
      groupBy(all, (r) => r.flavorTags.map((t) => flavorGroupOf(t)?.label ?? t)),
    ),
  clean_cup: quality('“잡맛 없이 깨끗함”을 고른 커피', 'clean.clean'),
  balance: quality('“조화로움”을 고른 커피', 'balance.harmonious'),
  astringency: quality('“떫게 남음”을 고른 커피', 'finish.astringent'),
  single_origin: (all) =>
    countLine(
      '싱글 오리진',
      all.filter((r) => r.bean?.is_blend === false),
    ),
  blend: (all) =>
    countLine(
      '블렌드',
      all.filter((r) => r.bean?.is_blend === true),
    ),
  washed: (all) => processLine('washed', all),
  natural: (all) => processLine('natural', all),
  honey: (all) => processLine('honey', all),
  anaerobic: (all) => processLine('anaerobic', all),
  infused: (all) => processLine('infused', all),
  processing: (all) =>
    topLine(
      '가공 방식',
      groupBy(all, (r) => [labelOf(PROCESSES, r.bean?.process)]),
    ),
  roast_level: (all) =>
    topLine(
      '로스팅',
      groupBy(all, (r) => [labelOf(ROAST_LEVELS, r.bean?.roast_level)]),
    ),
  origin: (all) =>
    topLine(
      '산지',
      groupBy(all, (r) => [r.bean?.origin_country]),
    ),
  variety: (all) =>
    topLine(
      '품종',
      groupBy(all, (r) => r.bean?.varieties ?? []),
    ),
  geisha: (all) =>
    countLine(
      '게이샤',
      all.filter((r) => r.bean?.varieties.includes('게이샤')),
    ),
  decaf: (all) =>
    countLine(
      '디카페인',
      all.filter((r) => r.drinkType === 'decaf'),
    ),
  signature: (all) =>
    countLine(
      '시그니처 음료',
      all.filter((r) => r.drinkType === 'signature'),
    ),
  hand_drip: brew('핸드드립', 'pour_over'),
  flannel_drip: brew('넬드립', 'flannel'),
  espresso: brew('에스프레소', 'espresso'),
  americano: brew('아메리카노', 'americano'),
  cold_brew: brew('콜드브루', 'cold_brew'),
  siphon: brew('사이펀', 'siphon'),
  aeropress: brew('에어로프레스', 'aeropress'),
  french_press: brew('프렌치프레스', 'french_press'),
  kissaten: cafeTag('킷사텐에서 마신 커피', '킷사텐'),
  jika_baisen: cafeTag('로스터리에서 마신 커피', '로스터리'),
  bean_selection: cafeTag('원두를 고를 수 있는 매장에서 마신 커피', '원두 선택 가능'),
}

/** 이 용어와 관련된 내 평가 경향 (PRD H-08). 관련 기록이 없으면 null */
export function myNote(termId: string, records: DrinkRecord[]): string | null {
  return NOTES[termId]?.(records) ?? null
}

/** 내 기록과 이어지는 용어들 */
export const NOTE_TERMS = Object.keys(NOTES)

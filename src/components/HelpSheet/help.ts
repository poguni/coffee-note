import type { EvalItem } from '../../content/evalItems'
import { glossaryTerm, type GlossaryTerm, type JpPhrase } from '../../content/glossary'

/** 도움말 시트에 보이는 내용 (DESIGN.md 6.4 공통 내용) */
export interface HelpContent {
  id: string
  /** 용어 사전 id (본 횟수·내 기록에서는). 용어 사전에 없는 평가 항목이면 없음 */
  termId?: string
  title: string
  /** 영어 · 일본어 */
  alt: string
  summary: string
  howTo: string
  levels: readonly string[] | null
  tip: string
  /** 관련 용어 (누르면 시트 안에서 그 용어로 바뀜) */
  related: { id: string; label: string }[]
  jpPhrase: JpPhrase | null
}

function relatedOf(term: GlossaryTerm | undefined) {
  return (term?.related ?? []).flatMap((id) => {
    const t = glossaryTerm(id)
    return t ? [{ id: t.id, label: t.ko }] : []
  })
}

export function helpForTerm(term: GlossaryTerm): HelpContent {
  return {
    id: term.id,
    termId: term.id,
    title: term.ko,
    alt: `${term.en} · ${term.ja}`,
    summary: term.summary,
    howTo: term.howTo,
    levels: term.levels,
    tip: term.pitfalls,
    related: relatedOf(term),
    jpPhrase: term.jpPhrase,
  }
}

/** 평가 항목 도움말: 용어 사전에 같은 용어가 있으면 관련 용어·일본어 문장도 함께 */
export function helpForItem(item: EvalItem): HelpContent {
  const term = item.glossaryId ? glossaryTerm(item.glossaryId) : undefined
  return {
    id: item.id,
    termId: item.glossaryId,
    title: item.label,
    alt: item.alt,
    summary: item.summary,
    howTo: item.howTo,
    levels: item.levels,
    tip: item.tip,
    related: relatedOf(term),
    jpPhrase: term?.jpPhrase ?? null,
  }
}

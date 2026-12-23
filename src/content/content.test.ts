import { describe, expect, test } from 'vitest'
import { DRINK_TYPE_LABEL, type DrinkType } from './drinks'
import { EVAL_FORMS, INTENSITY_KEYS, evalItem, scoresForType } from './evalItems'
import { FLAVOR_GROUPS, flavorColor, flavorGroupOf, flavorTag } from './flavors'
import { GLOSSARY, GLOSSARY_CATEGORIES, glossaryTerm, searchGlossary } from './glossary'
import { FIRST_QUESTION, TASTE_QUESTIONS } from './tasteQuestions'
import { PROCESSES, QUALITY_GROUPS, qualityLabel } from './options'

describe('용어 사전 데이터', () => {
  test('52개: 맛 평가 12, 원두 16, 추출·음료 20, 매장·일본 4 (시안 29개 + 부록 A)', () => {
    expect(GLOSSARY).toHaveLength(52)
    const count = (c: string) => GLOSSARY.filter((t) => t.category === c).length
    expect([count('taste'), count('bean'), count('brew'), count('shop')]).toEqual([12, 16, 20, 4])
    expect(Object.keys(GLOSSARY_CATEGORIES)).toEqual(['taste', 'bean', 'brew', 'shop'])
  })

  test('id가 겹치지 않고, 관련 용어는 실제로 있는 용어', () => {
    expect(new Set(GLOSSARY.map((t) => t.id)).size).toBe(GLOSSARY.length)
    for (const t of GLOSSARY)
      for (const r of t.related) expect(glossaryTerm(r), `${t.ko} → ${r}`).toBeDefined()
  })

  test('단계가 있으면 5개이고 비어 있지 않다', () => {
    for (const t of GLOSSARY.filter((t) => t.levels)) {
      expect(t.levels).toHaveLength(5)
      for (const l of t.levels!) expect(l.trim()).not.toBe('')
    }
  })

  test('한·영·일 어느 것으로도 같은 용어를 찾는다 (바디, body, ボディ)', () => {
    for (const q of ['바디', 'body', 'BODY', 'ボディ', 'ぼでぃ'])
      expect(searchGlossary(q).map((t) => t.id)).toContain('body')
    expect(searchGlossary('ネルドリップ').map((t) => t.id)).toEqual(['flannel_drip'])
    expect(searchGlossary('클린 컵').map((t) => t.id)).toContain('clean_cup')
  })

  test('분류와 검색어를 함께 거른다', () => {
    expect(searchGlossary('', 'shop')).toHaveLength(4)
    expect(searchGlossary('바디', 'bean')).toEqual([])
  })
})

describe('평가 항목', () => {
  test('강도 6항목의 단계 글자는 용어 사전과 같다', () => {
    for (const k of INTENSITY_KEYS) expect(evalItem(k).levels).toEqual(glossaryTerm(k)!.levels)
    expect(evalItem('body').levels[1]).toBe('진한 차')
  })

  test('모든 유형의 항목이 있고 단계는 5개', () => {
    for (const type of Object.keys(DRINK_TYPE_LABEL) as DrinkType[]) {
      for (const id of EVAL_FORMS[type].extra) expect(evalItem(id).levels).toHaveLength(5)
    }
  })

  test('유형별 양식: 블랙·디카페인은 강도, 우유·크림·시그니처는 유형 항목', () => {
    expect(EVAL_FORMS.black).toMatchObject({ intensity: true, qualities: true, extra: [] })
    expect(EVAL_FORMS.decaf.extra).toEqual(['decaf_satisfaction'])
    expect(EVAL_FORMS.milk.intensity).toBe(false)
    expect(EVAL_FORMS.milk.extra).toEqual([
      'coffee_presence',
      'milk_balance',
      'foam',
      'sweetness',
      'temperature',
    ])
    expect(EVAL_FORMS.cream.extra).toEqual(['cream_texture', 'cream_balance', 'sweetness'])
    expect(EVAL_FORMS.signature.extra).toHaveLength(5)
  })

  test('유형을 바꾸면 그 유형에 없는 값은 저장하지 않는다', () => {
    const intensity = { body: 2, acidity: 4, wrong: 3 }
    const typeScores = { foam: 4, decaf_satisfaction: 3 }
    const qualities = ['acidity.bright']
    expect(scoresForType('black', intensity, typeScores, qualities)).toEqual({
      intensity: { body: 2, acidity: 4 },
      type_scores: {},
      qualities: ['acidity.bright'],
    })
    expect(scoresForType('milk', intensity, typeScores, qualities)).toEqual({
      intensity: {},
      type_scores: { foam: 4 },
      qualities: [],
    })
    expect(scoresForType('decaf', {}, typeScores, []).type_scores).toEqual({
      decaf_satisfaction: 3,
    })
  })

  test('1~5 정수가 아니면 버린다', () => {
    expect(
      scoresForType('black', { body: 0, aroma: 6, finish: 2.5, acidity: 5 }, {}, []).intensity,
    ).toEqual({ acidity: 5 })
  })
})

describe('질문형 맛 표현 도우미 (E-08)', () => {
  test('모든 답은 있는 질문이나 추천 태그로 이어지고, 닿지 않는 질문이 없다', () => {
    const seen = new Set<string>()
    const visit = (id: string) => {
      expect(TASTE_QUESTIONS[id], id).toBeDefined()
      seen.add(id)
      for (const a of TASTE_QUESTIONS[id].answers)
        if ('next' in a) visit(a.next)
        else expect(a.tags.length, a.label).toBeGreaterThan(0)
    }
    visit(FIRST_QUESTION)
    expect([...seen].sort()).toEqual(Object.keys(TASTE_QUESTIONS).sort())
  })
})

describe('향미·선택지', () => {
  test('향미 12범주, 세부 태그가 겹치지 않는다', () => {
    expect(FLAVOR_GROUPS).toHaveLength(12)
    for (const g of FLAVOR_GROUPS) expect(new Set(g.tags).size).toBe(g.tags.length)
  })

  test('"큰 범주 · 세부"로 저장하고 범주 색을 찾는다', () => {
    const floral = FLAVOR_GROUPS[0]
    expect(flavorTag(floral, '자스민')).toBe('꽃 · 자스민')
    expect(flavorGroupOf('꽃 · 자스민')?.id).toBe('floral')
    expect(flavorGroupOf('초콜릿·견과 · 다크초콜릿')?.id).toBe('choco')
    expect(flavorGroupOf('복숭아 아이스티')).toBeNull()
    expect(flavorColor('꽃 · 자스민')).toBe(floral.color)
  })

  test('선택지에 붙인 용어는 용어 사전에 있다', () => {
    const glossaryIds = [
      ...PROCESSES.flatMap((p) => (p.glossary ? [p.glossary] : [])),
      ...QUALITY_GROUPS.flatMap((g) => g.choices.flatMap((c) => (c.glossary ? [c.glossary] : []))),
    ]
    for (const id of glossaryIds) expect(glossaryTerm(id), id).toBeDefined()
  })

  test('질 체크 저장 값을 글자로', () => {
    expect(qualityLabel('body.silky')).toBe('실키함')
    expect(qualityLabel('unknown')).toBe('unknown')
  })
})

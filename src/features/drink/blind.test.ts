import { describe, expect, it } from 'vitest'
import { blindSummary, compareBlind } from './blind'

const levels = (tags: string[], notes: string[]) =>
  compareBlind(tags, notes).notes.map((n) => n.level)

describe('블라인드 비교 (E-07)', () => {
  it('같은 향미, 같은 계열, 다른 향미를 가린다', () => {
    const r = compareBlind(['꽃 · 자스민', '시트러스 · 오렌지'], ['자스민', '레몬', '캐러멜'])
    expect(r.notes.map((n) => n.level)).toEqual(['exact', 'near', 'none'])
    expect(blindSummary(r)).toBe('컵 노트 3개 중 1개가 같고, 1개는 같은 계열이에요.')
  })
  it('다르게 적은 말, 덧붙인 말, 범주만 적은 말도 찾는다', () => {
    expect(levels(['단맛 · 캐러멜'], ['솔티드 카라멜'])).toEqual(['exact'])
    expect(levels(['시트러스 · 오렌지'], ['오렌지 껍질', '감귤'])).toEqual(['exact', 'near'])
    expect(levels(['초콜릿·견과 · 다크초콜릿'], ['초콜렛'])).toEqual(['near'])
    expect(levels(['핵과·열대 과일 · 자두'], ['플럼'])).toEqual(['exact'])
  })
  it('한 글자 향미는 다른 낱말 속에서 찾지 않는다', () => {
    expect(levels(['사과·포도 · 배'], ['배럴 숙성', '배'])).toEqual(['none', 'exact'])
    expect(levels(['발효 · 럼'], ['플럼'])).toEqual(['none'])
  })
  it('직접 적은 향미는 글자가 같으면 같은 것으로 본다', () => {
    expect(levels(['복숭아 아이스티', '흙내음'], ['흙 내음', '복숭아'])).toEqual(['exact', 'exact'])
    expect(blindSummary(compareBlind(['꽃 · 장미'], ['땅콩']))).toContain('다르게 느꼈어요')
  })
})

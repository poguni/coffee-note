import { describe, expect, test } from 'vitest'
import { NAV_ITEMS, TAB_ITEMS, navAriaLabel, pick } from './nav'

describe('메뉴', () => {
  test('하단 메뉴는 홈 · 지도 · 용어 사전 · 내 취향 순서 (가운데 새 기록은 따로)', () => {
    expect(TAB_ITEMS.map((i) => i.key)).toEqual(['home', 'map', 'glossary', 'taste'])
  })

  test('테마별 하단 메뉴 이름 (DESIGN.md 12.1)', () => {
    const names = (theme: 'roastery' | 'lab' | 'kissaten') =>
      TAB_ITEMS.map((i) => pick(i.mobile!, theme))
    expect(names('roastery')).toEqual(['홈', '지도', '용어 사전', '내 취향'])
    expect(names('lab')).toEqual(['기록', '지도', '용어 사전', '분석'])
    expect(names('kissaten')).toEqual(['여권', '지도', '회화집', '취향'])
  })

  test('데스크톱 메뉴에는 설정이 있다 (구현 계획 3장 11)', () => {
    expect(NAV_ITEMS.map((i) => i.key)).toContain('settings')
  })

  test('낭독 이름은 보이는 이름을 담고, 다를 때만 공통 이름을 붙인다', () => {
    expect(navAriaLabel('홈', '홈')).toBeUndefined()
    expect(navAriaLabel('여권', '홈')).toBe('여권, 홈')
  })
})

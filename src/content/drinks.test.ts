import { describe, expect, test } from 'vitest'
import { QUICK_TYPES, quickTypeOf, servedLabel } from './drinks'

describe('빠른 기록 음료 유형 (구현 계획 3장 3)', () => {
  test('칩 5개와 DB 값', () => {
    expect(QUICK_TYPES.map((t) => [t.label, t.drink_type, t.brew_method])).toEqual([
      ['핸드드립', 'black', 'pour_over'],
      ['에스프레소', 'black', 'espresso'],
      ['아메리카노', 'black', 'americano'],
      ['라떼·우유', 'milk', null],
      ['시그니처', 'signature', null],
    ])
  })

  test('저장된 값으로 칩을 되찾는다 (자세한 기록에서 고른 방식은 없을 수 있음)', () => {
    expect(quickTypeOf('black', 'espresso')?.label).toBe('에스프레소')
    expect(quickTypeOf('milk', null)?.label).toBe('라떼·우유')
    expect(quickTypeOf('black', 'flannel')).toBeNull()
  })

  test('일본 매장 노선 표기는 일본어 추출 방식 이름', () => {
    expect(servedLabel('black', 'flannel', 'ja')).toBe('ネルドリップ')
    expect(servedLabel('black', 'pour_over')).toBe('핸드드립')
    expect(servedLabel('milk', null)).toBe('우유 음료')
  })
})

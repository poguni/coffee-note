import { expect, it } from 'vitest'
import { frequentTerms } from './helpCounts'

it('두 번 이상 연 용어만 많은 순으로 5개, 없는 용어는 뺀다 (H-06)', () => {
  const counts = { body: 7, natural: 5, washed: 1, gone: 9, v60: 2, honey: 3, blend: 4, decaf: 2 }
  expect(frequentTerms(counts).map((t) => t.id)).toEqual([
    'body',
    'natural',
    'blend',
    'honey',
    'v60',
  ])
})

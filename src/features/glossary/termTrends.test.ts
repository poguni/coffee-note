import { describe, expect, it } from 'vitest'
import { glossaryTerm } from '../../content/glossary'
import { makeRecord } from '../../test/records'
import type { Bean } from '../record/types'
import { myNote, NOTE_TERMS } from './termTrends'

const bean = (process: string) => ({ process, varieties: [], roaster_notes: [] }) as unknown as Bean
let n = 0
const rec = (over: Parameters<typeof makeRecord>[0]) => makeRecord({ id: `r${++n}`, ...over })

describe('내 기록에서는 (H-08)', () => {
  it('용어는 모두 용어 사전에 있다', () => {
    for (const id of NOTE_TERMS) expect(glossaryTerm(id), id).toBeDefined()
  })
  it('관련 기록이 없으면 보여 주지 않는다', () => {
    expect(myNote('body', [])).toBeNull()
    expect(myNote('washed', [])).toBeNull()
    expect(myNote('altitude', [rec({})])).toBeNull()
  })
  it('강도: 평균 단계와, 양쪽에 2잔 이상 있으면 더 좋아한 쪽', () => {
    const light = [5, 4].map((stars) => rec({ stars, intensity: { body: 2 } }))
    expect(myNote('body', light)).toBe('2잔에 매긴 내 평균은 2.0단계예요.')
    const heavy = [3, 3].map((stars) => rec({ stars, intensity: { body: 4 } }))
    expect(myNote('body', [...light, ...heavy])).toBe(
      '4잔에 매긴 내 평균은 3.0단계예요. 1~2단계로 느낀 커피에 더 높은 점수를 줬어요 (평균 4.5점, 반대쪽은 3.0점).',
    )
  })
  it('평균 차이가 딱 0.3점이어도 취향 문장을 붙인다', () => {
    const cups = [4.5, 4, 4, 4].map((stars, i) =>
      rec({ stars, intensity: { body: i < 2 ? 1 : 5 } }),
    )
    expect(myNote('body', cups)).toContain('1~2단계로 느낀 커피에 더 높은 점수')
  })
  it('가공 방식: 잔 수와 평균, 견줄 만큼 있으면 가장 높게 평가했는지', () => {
    const washed = [4.5, 4].map((stars) => rec({ stars, bean: bean('washed') }))
    const one = rec({ stars: 3, bean: bean('natural') })
    expect(myNote('washed', [...washed, one])).toBe('워시드 2잔, 평균 4.3점이에요.')
    const both = [...washed, one, rec({ stars: 3, bean: bean('natural') })]
    expect(myNote('washed', both)).toContain('가장 높게 평가한 가공 방식이에요')
    expect(myNote('natural', both)).toBe('내추럴 2잔, 평균 3.0점이에요.')
    expect(myNote('processing', both)).toContain('가장 많이 기록한 가공 방식: 내추럴 (2잔')
  })
})

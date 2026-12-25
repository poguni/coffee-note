import { describe, expect, it } from 'vitest'
import { EMPTY_BEAN } from '../visit/api'
import { buildLabelPrompt, fillBean, LabelParseError, parseLabel } from './label'

const ANSWER = {
  name: ' 에티오피아 예가체프 코체레 ',
  roaster: '모노 로스터스',
  origin_country: '에티오피아',
  origin_region: '예가체프 코체레',
  is_blend: false,
  varieties: ['74110', '74110', 3],
  process: 'Washed',
  roast_level: 'light',
  cup_notes: ['자스민', '레몬', ''],
}

describe('buildLabelPrompt', () => {
  it('마신 음료 이름으로 메뉴판의 원두를 고르게 한다', () => {
    expect(buildLabelPrompt(' 케냐 AA ')).toContain('내가 마신 "케냐 AA"')
    expect(buildLabelPrompt('')).not.toContain('내가 마신')
  })
})

describe('parseLabel', () => {
  it('코드 블록에 든 답도 읽고 원두 칸의 값으로 바꾼다', () => {
    expect(parseLabel('```json\n' + JSON.stringify(ANSWER) + '\n```')).toEqual({
      name: '에티오피아 예가체프 코체레',
      roaster: '모노 로스터스',
      originCountry: '에티오피아',
      originRegion: '예가체프 코체레',
      isBlend: false,
      varieties: ['74110'],
      process: 'washed',
      roastLevel: 'light',
      roasterNotes: ['자스민', '레몬'],
    })
  })

  it('없는 값과 선택지에 없는 값은 비우고, 긴 글은 한도까지만 둔다', () => {
    const label = parseLabel(
      JSON.stringify({
        name: '가'.repeat(200),
        roaster: null,
        process: 'magic',
        is_blend: 'false',
        cup_notes: '레몬',
      }),
    )
    expect(label).toEqual({ ...EMPTY_BEAN, name: '가'.repeat(100) })
  })

  it.each(['사진을 읽을 수 없어요', '{"name": "케', ''])('JSON이 아니면 알린다 (%s)', (answer) => {
    expect(() => parseLabel(answer)).toThrow(LabelParseError)
  })
})

describe('fillBean', () => {
  const label = parseLabel(JSON.stringify(ANSWER))

  it('빈칸만 채우고, 이미 적은 칸은 사진과 달라도 그대로 둔다', () => {
    const bean = {
      ...EMPTY_BEAN,
      name: '내가 적은 이름',
      originCountry: '에티오피아',
      isBlend: false,
      roasterNotes: ['꿀'],
    }
    const { patch, filled, kept } = fillBean(bean, label)
    expect(patch).toEqual({
      roaster: '모노 로스터스',
      originRegion: '예가체프 코체레',
      varieties: ['74110'],
      process: 'washed',
      roastLevel: 'light',
    })
    expect(filled).toEqual(['로스터리', '지역 · 농장', '품종', '가공 방식', '로스팅 정도'])
    expect(kept).toEqual(['원두 이름', '로스터 컵 노트'])
  })

  it('사진에서 찾지 못한 칸은 건드리지 않는다', () => {
    expect(fillBean({ ...EMPTY_BEAN, name: '케냐' }, EMPTY_BEAN)).toEqual({
      patch: {},
      filled: [],
      kept: [],
    })
  })
})

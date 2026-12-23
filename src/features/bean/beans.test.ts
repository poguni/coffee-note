import { describe, expect, it } from 'vitest'
import { makeRecord } from '../../test/records'
import { beanLabel, groupBeans, searchBeans } from './beans'

const guji = { id: 'b1', name: '구지 함벨라', roaster: '모노', origin_country: '에티오피아' }
const records = [
  makeRecord({ id: 'd3', bean: guji, cafe: { id: 'c2', name: 'コーヒー' } }),
  makeRecord({ id: 'd2', bean: { id: 'b2', origin_country: '케냐', origin_region: '니에리' } }),
  makeRecord({ id: 'd1', bean: guji }),
  makeRecord({ id: 'd0' }),
]

describe('원두 모으기', () => {
  it('원두마다 기록을 모으고, 원두가 없는 기록은 뺀다', () => {
    const uses = groupBeans(records)
    expect(uses.map((u) => [u.bean.id, u.records.map((r) => r.id)])).toEqual([
      ['b1', ['d3', 'd1']],
      ['b2', ['d2']],
    ])
  })

  it('이름이 없으면 산지로 부른다', () => {
    expect(groupBeans(records).map((u) => beanLabel(u.bean))).toEqual([
      '구지 함벨라',
      '케냐 니에리',
    ])
  })

  it('로스터리·산지·매장 이름으로 찾고, 가타카나·히라가나를 가리지 않는다', () => {
    const uses = groupBeans(records)
    const ids = (q: string) => searchBeans(uses, q).map((u) => u.bean.id)
    expect(ids('에티오피아')).toEqual(['b1'])
    expect(ids('니에리')).toEqual(['b2'])
    expect(ids('こーひー')).toEqual(['b1'])
    expect(ids('')).toEqual(['b1', 'b2'])
    expect(ids('없는 원두')).toEqual([])
  })
})

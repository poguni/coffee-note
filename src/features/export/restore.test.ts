import { describe, expect, it } from 'vitest'
import type { Backup } from './backup'
import { parseBackup, planRestore, RestoreError } from './restore'

const backup = (tables: Partial<Record<keyof Backup, unknown[]>>) =>
  parseBackup(JSON.stringify({ app: 'coffee-note', version: 1, ...tables }))
const ids = (rows: unknown[]) => rows.map((r) => (r as { id: string }).id)

const FILE = backup({
  cn_cafes: [
    { id: 'c1', provider: 'kakao', provider_place_id: 'p1' },
    { id: 'c2', provider: 'manual', provider_place_id: null },
  ],
  cn_visits: [
    { id: 'v1', cafe_id: 'c1' },
    { id: 'v2', cafe_id: 'c2' },
    { id: 'v3', cafe_id: 'gone' },
  ],
  cn_beans: [{ id: 'b1' }],
  cn_drinks: [
    { id: 'd2', visit_id: 'v2', bean_id: 'gone', seq: 12 },
    { id: 'd1', visit_id: 'v1', bean_id: 'b1', seq: 3 },
    { id: 'd3', visit_id: 'v3', bean_id: null, seq: 4 },
  ],
  cn_bean_purchases: [{ id: 'bp1', cafe_id: 'c1' }],
  cn_collections: [{ id: 'k1' }],
  cn_collection_cafes: [
    { collection_id: 'k1', cafe_id: 'c1' },
    { collection_id: 'k1', cafe_id: 'gone' },
  ],
})

describe('parseBackup', () => {
  it('나중에 생긴 표가 없는 옛 백업도 읽는다', () => {
    expect(backup({ cn_cafes: [{ id: 'c' }] }).cn_collections).toEqual([])
  })

  it.each([
    ['글이 아님', '한 잔,방문일'],
    ['다른 앱', '{"app":"travel"}'],
    ['새 버전', '{"app":"coffee-note","version":2}'],
    ['표가 목록이 아님', '{"app":"coffee-note","version":1,"cn_cafes":{}}'],
    ['행에 id가 없음', '{"app":"coffee-note","version":1,"cn_cafes":[{"name":"a"}]}'],
  ])('쓸 수 없는 파일을 알린다: %s', (_, text) => {
    expect(() => parseBackup(text)).toThrow(RestoreError)
  })
})

describe('planRestore', () => {
  it('빈 계정에는 모두 넣되, 이어진 것이 없는 행은 빼고 기록한 순서를 지킨다', () => {
    const plan = planRestore(FILE, backup({}))
    expect(ids(plan.cn_cafes)).toEqual(['c1', 'c2'])
    expect(ids(plan.cn_visits)).toEqual(['v1', 'v2'])
    expect(plan.cn_drinks).toMatchObject([
      { id: 'd1', bean_id: 'b1' },
      { id: 'd2', bean_id: null },
    ])
    expect(plan.cn_collection_cafes).toEqual([{ collection_id: 'k1', cafe_id: 'c1' }])
  })

  it('이미 다 있으면 더할 것이 없다', () => {
    const now = planRestore(FILE, backup({}))
    const plan = planRestore(FILE, { ...FILE, ...now })
    expect(Object.values(plan).flat()).toEqual([])
  })

  it('잔에 쓰이지 않는 원두는 넣지 않는다', () => {
    const plan = planRestore(FILE, { ...FILE, cn_beans: [] })
    expect(plan.cn_beans).toEqual([])
  })

  it('같은 장소를 다시 저장한 매장이 있으면 그 매장에 잇는다', () => {
    const now = backup({ cn_cafes: [{ id: 'new', provider: 'kakao', provider_place_id: 'p1' }] })
    const plan = planRestore(FILE, now)
    expect(ids(plan.cn_cafes)).toEqual(['c2'])
    expect(plan.cn_visits).toMatchObject([
      { id: 'v1', cafe_id: 'new' },
      { id: 'v2', cafe_id: 'c2' },
    ])
    expect(plan.cn_bean_purchases).toMatchObject([{ cafe_id: 'new' }])
    expect(plan.cn_collection_cafes).toMatchObject([{ cafe_id: 'new' }])
  })

  it('사진은 방문마다 3장, 대표 1장까지만 넣는다', () => {
    const photo = (id: string, is_cover: boolean) => ({
      id,
      visit_id: 'v1',
      drink_id: 'x',
      is_cover,
    })
    const file = { ...FILE, cn_photos: [photo('p1', true), photo('p2', false), photo('p3', false)] }
    const now = {
      ...FILE,
      cn_photos: [photo('n1', true)],
    } as unknown as Backup
    expect(planRestore(file as unknown as Backup, now).cn_photos).toMatchObject([
      { id: 'p1', is_cover: false, drink_id: null },
      { id: 'p2' },
    ])
  })
})

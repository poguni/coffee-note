import { describe, expect, it } from 'vitest'
import { makeRecord } from '../../test/records'
import { NO_VISIT_RATING } from '../record/defaults'
import type { Photo } from '../record/types'
import {
  beanChanges,
  draftSignature,
  drinkValues,
  newDrinkDraft,
  notesHidden,
  patchDrink,
  restoreVisitDraft,
  visitDraftFrom,
  type SavedVisitDraft,
  type VisitDetail,
} from './api'

const photo = (id: string): Photo => ({
  id,
  kind: 'drink',
  drink_id: null,
  storage_path: `u/v/${id}.webp`,
  thumb_path: `u/v/${id}_thumb800.webp`,
  is_cover: false,
  sort_order: 0,
})
function visit(drinkIds: string[], photoIds: string[] = []): VisitDetail {
  const drinks = drinkIds.map((id) => makeRecord({ id, name: id }))
  return {
    id: 'v1',
    visitedAt: '2026-12-14',
    isDetailed: true,
    cafe: drinks[0].cafe,
    rating: NO_VISIT_RATING,
    drinks,
    photos: photoIds.map(photo),
  }
}
function saved(v: VisitDetail, change: Partial<SavedVisitDraft['draft']> = {}): SavedVisitDraft {
  const draft = visitDraftFrom(v)
  return {
    draft: { ...draft, ...change },
    known: { drinks: v.drinks.map((d) => d.id), photos: v.photos.map((p) => p.id) },
    base: draftSignature(draft),
  }
}
const newPhoto = (key: string) => ({ key, kind: 'cafe' as const })

describe('블라인드 기록 저장 (E-07)', () => {
  it('공개하지 않고 저장하면 지금까지 고른 향미를, 공개했으면 그때 고른 향미를 남긴다', () => {
    const d = { ...newDrinkDraft(), flavorTags: ['꽃 · 장미'], blindTags: ['꽃 · 자스민'] }
    expect(drinkValues({ ...d, blindFrom: [] }, 'KR').blind_tags).toEqual(['꽃 · 장미'])
    // 가리기 전에 골라 둔 향미는 뺍니다
    expect(drinkValues({ ...d, blindFrom: ['꽃 · 장미'] }, 'KR').blind_tags).toEqual([])
    expect(drinkValues(d, 'KR').blind_tags).toEqual(['꽃 · 자스민'])
  })
})

it('같은 원두를 쓰는 다른 잔이 고르는 중이면 컵 노트를 함께 가린다 (E-07)', () => {
  const cup = (beanId: string | null, blindFrom: string[] | null = null) => ({
    ...newDrinkDraft(),
    beanId,
    blindFrom,
  })
  const drinks = [cup('b1', []), cup('b1'), cup('b2'), cup(null)]
  expect(drinks.map((d) => notesHidden(d, drinks))).toEqual([true, true, false, false])

  // 연결을 끊어도 같은 컵 노트가 남아 있으면 가립니다
  const noted = (beanId: string | null, blindFrom: string[] | null = null) => {
    const d = cup(beanId, blindFrom)
    return { ...d, bean: { ...d.bean, roasterNotes: ['자스민'] } }
  }
  const split = [noted(null, []), noted('b1'), cup('b2')]
  expect(split.map((d) => notesHidden(d, split))).toEqual([true, true, false])
})

describe('임시 저장 되살리기', () => {
  it('앱이 새로워지기 전의 임시 저장에 없는 칸은 빈 값으로 채운다', () => {
    const s = saved(visit(['a']))
    const { blindTags: _b, blindFrom: _i, ...old } = s.draft.drinks[0]
    void [_b, _i]
    s.draft.drinks = [{ ...old, name: '쓰던 이름' } as (typeof s.draft.drinks)[number]]
    expect(restoreVisitDraft(s, visit(['a'])).drinks[0]).toMatchObject({
      name: '쓰던 이름',
      blindTags: [],
      blindFrom: null,
    })
  })

  it('그 사이 바뀐 것이 없으면 쓰던 값 그대로', () => {
    const s = saved(visit(['a', 'b']), { memo: '쓰던 메모' })
    expect(restoreVisitDraft(s, visit(['a', 'b']))).toEqual(s.draft)
  })

  it('다른 곳에서 더한 잔·사진은 넣고, 지워진 것은 빼고, 내가 뺀 잔은 되살리지 않는다', () => {
    const before = visit(['a', 'b', 'c'], ['p1', 'p2'])
    const s = saved(before)
    s.draft.drinks = [...s.draft.drinks.filter((d) => d.id !== 'b'), newDrinkDraft()]
    const r = restoreVisitDraft(s, visit(['a', 'b', 'd'], ['p2', 'p3']))
    expect(r.drinks.map((d) => d.id)).toEqual(['a', null, 'd'])
    expect(r.photos.map((p) => p.existing?.id)).toEqual(['p2', 'p3'])
  })

  it('사진이 3장을 넘으면 저장된 사진은 지키고 새 사진부터 뺀다', () => {
    const s = saved(visit(['a'], ['p1']))
    s.draft.photos = [newPhoto('n1'), ...s.draft.photos, newPhoto('n2')]
    const r = restoreVisitDraft(s, visit(['a'], ['p1', 'p2']))
    expect(r.photos.map((p) => p.existing?.id ?? p.key)).toEqual(['n1', 'p1', 'p2'])
  })
})

describe('함께 쓰는 원두 (R-07)', () => {
  const withBean = (ids: string[], name: string) => {
    const v = visit(ids)
    v.drinks = v.drinks.map((d) => makeRecord({ id: d.id, name: d.id, bean: { id: 'b1', name } }))
    return v
  }

  it('고친 칸만 저장하고, 고치지 않았으면 아무것도 저장하지 않는다', () => {
    const d = visitDraftFrom(withBean(['a'], '구지')).drinks[0]
    expect(beanChanges(d)).toEqual({})
    expect(beanChanges({ ...d, bean: { ...d.bean, process: 'washed' } })).toEqual({
      process: 'washed',
    })
    expect(beanChanges({ ...d, bean: { ...d.bean, name: '', roaster: '모노' } })).toEqual({
      name: null,
      roaster: '모노',
    })
  })

  it('이어 쓸 때 고치지 않은 원두는 서버의 지금 값, 고치던 원두는 쓰던 값으로 모든 잔을 맞춘다', () => {
    const s = saved(withBean(['a'], '옛 이름'))
    const server = withBean(['a', 'd'], '새 이름')
    expect(restoreVisitDraft(s, server).drinks.map((d) => d.bean.name)).toEqual([
      '새 이름',
      '새 이름',
    ])
    s.draft.drinks = patchDrink(s.draft.drinks, 'a', {
      bean: { ...s.draft.drinks[0].bean, name: '쓰던 이름' },
    })
    expect(restoreVisitDraft(s, server).drinks.map((d) => d.bean.name)).toEqual([
      '쓰던 이름',
      '쓰던 이름',
    ])
  })

  const drink = (key: string, beanId: string | null, name = '') => {
    const d = newDrinkDraft()
    const bean = { ...d.bean, name }
    return { ...d, key, beanId, bean, beanBase: bean }
  }

  it('같은 원두를 쓰는 잔은 원두 값이 함께 바뀐다', () => {
    const list = [drink('1', 'b1', '구지'), drink('2', 'b1', '구지'), drink('3', null, '구지')]
    const next = patchDrink(list, '1', { bean: { ...list[0].bean, name: '함벨라' } })
    expect(next.map((d) => d.bean.name)).toEqual(['함벨라', '함벨라', '구지'])
  })

  it('다른 잔이 쓰는 원두를 고르면 그 잔에서 고친 값을 따르고, 빼기는 그 잔에만', () => {
    const list = [drink('1', 'b1', '고친 이름'), drink('2', null)]
    const picked = patchDrink(list, '2', {
      beanId: 'b1',
      bean: { ...list[1].bean, name: '옛 이름' },
    })
    expect(picked[1]).toMatchObject({ beanId: 'b1', bean: { name: '고친 이름' } })
    const cleared = patchDrink(picked, '2', { beanId: null, bean: drink('x', null).bean })
    expect(cleared.map((d) => [d.beanId, d.bean.name])).toEqual([
      ['b1', '고친 이름'],
      [null, ''],
    ])
  })
})

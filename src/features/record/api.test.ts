import { describe, expect, test, vi } from 'vitest'

vi.mock('../../lib/supabase', () => ({ supabase: {} }))
const { coverFor, toDrinkRecord } = await import('./api')
import type { Photo } from './types'

const photo = (over: Partial<Photo>): Photo => ({
  id: 'p',
  kind: 'drink',
  drink_id: null,
  storage_path: 'u/v/p.webp',
  thumb_path: 'u/v/p_thumb800.webp',
  is_cover: false,
  sort_order: 0,
  ...over,
})

describe('대표 사진 고르기 (PRD P-03)', () => {
  test('이 잔의 음료 사진 → 방문 대표 사진 → 첫 사진', () => {
    const cafe = photo({ id: 'cafe', kind: 'cafe', is_cover: true })
    const mine = photo({ id: 'mine', kind: 'drink', drink_id: 'd1', sort_order: 1 })
    const other = photo({ id: 'other', kind: 'drink', drink_id: 'd2', sort_order: 2 })
    expect(coverFor('d1', [cafe, mine, other])?.id).toBe('mine')
    expect(coverFor('d3', [cafe, mine, other])?.id).toBe('cafe')
    expect(coverFor('d3', [other])?.id).toBe('other')
    expect(coverFor('d1', [])).toBeNull()
  })
})

describe('DB 행 → 한 잔', () => {
  test('점수는 0.5 단위로, 사진은 대표 먼저 순서대로', () => {
    const r = toDrinkRecord(
      {
        id: 'd1',
        seq: 7,
        name: '라떼',
        drink_type: 'milk',
        brew_method: null,
        temperature: 'ice',
        overall: 7,
        note: null,
        flavor_tags: [],
        blind_tags: null,
        intensity: null,
        size: null,
        price: null,
        currency: null,
        reorder: 'maybe',
        type_scores: { foam: 4, wrong: 'x' },
        qualities: null,
        created_at: '2026-12-20T00:00:00Z',
        bean: null,
      },
      {
        id: 'v1',
        visited_at: '2026-12-20',
        is_detailed: false,
        rating_mood: 9,
        rating_seat: null,
        rating_service: null,
        rating_value: null,
        revisit: 'bogus',
        memo: null,
        cafe: null,
        photos: [
          photo({ id: 'b', sort_order: 1 }),
          photo({ id: 'a', sort_order: 0, is_cover: true }),
        ],
      },
    )
    expect(r.stars).toBe(3.5)
    expect(r.temperature).toBe('ice')
    expect(r.intensity).toEqual({})
    // 자세한 항목: 숫자가 아닌 점수는 버리고, 모르는 의향 값은 비움
    expect(r.typeScores).toEqual({ foam: 4 })
    expect(r.qualities).toEqual([])
    expect(r.reorder).toBe('maybe')
    expect(r.visit.ratings.rating_mood).toBe(4.5)
    expect(r.visit.ratings.rating_seat).toBe(0)
    expect(r.visit.revisit).toBeNull()
    expect(r.photos.map((p) => p.id)).toEqual(['a', 'b'])
  })
})

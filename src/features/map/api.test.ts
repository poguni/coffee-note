import { describe, expect, test, vi } from 'vitest'

// 이 테스트는 DB를 부르지 않으므로 Supabase 클라이언트를 빈 것으로 바꿉니다
vi.mock('../../lib/supabase', () => ({ supabase: {} }))
const { isStale, REFRESH_AFTER_DAYS } = await import('./api')

describe('isStale (구글 좌표 30일 갱신)', () => {
  const now = Date.parse('2026-12-22T00:00:00Z')
  const daysAgo = (d: number) => new Date(now - d * 24 * 60 * 60 * 1000).toISOString()

  test('25일이 지난 좌표나 받은 시각이 없는 좌표는 다시 받는다', () => {
    expect(REFRESH_AFTER_DAYS).toBeLessThan(30)
    expect(isStale(daysAgo(26), now)).toBe(true)
    expect(isStale(null, now)).toBe(true)
  })

  test('25일이 안 된 좌표는 그대로 둔다', () => {
    expect(isStale(daysAgo(24), now)).toBe(false)
    expect(isStale(daysAgo(0), now)).toBe(false)
  })
})

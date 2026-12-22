import { describe, expect, test } from 'vitest'
import { longDate, shortDate, todayISO } from './dates'

describe('방문일 표시 (여러 해의 기록을 구분하도록 연도까지)', () => {
  test('짧은 날짜는 2026.12.14, 월·일은 두 자리', () => {
    expect(shortDate('2026-12-14')).toBe('2026.12.14')
    expect(shortDate('2024-01-05')).toBe('2024.01.05')
  })

  test('긴 날짜는 2024년 1월 15일', () => {
    expect(longDate('2024-01-15')).toBe('2024년 1월 15일')
  })

  test('오늘 날짜는 기기 시간대의 YYYY-MM-DD', () => {
    expect(todayISO(new Date(2026, 0, 3))).toBe('2026-01-03')
  })
})

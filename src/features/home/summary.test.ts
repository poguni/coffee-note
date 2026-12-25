import { describe, expect, test } from 'vitest'
import { makeRecord } from '../../test/records'
import { homeSummary, monthDiffText } from './summary'

describe('홈 요약 4칸', () => {
  const today = new Date(2026, 0, 10) // 2026년 1월 10일: 지난달은 2025년 12월
  const records = [
    makeRecord({
      id: 'a',
      visitId: 'v1',
      visitedAt: '2026-01-05',
      isDetailed: true,
      flavorTags: ['꽃 · 자스민', '꽃 · 장미'],
    }),
    makeRecord({ id: 'b', visitId: 'v1', visitedAt: '2026-01-05', flavorTags: ['꽃 · 홍차'] }),
    makeRecord({
      id: 'c',
      visitId: 'v2',
      visitedAt: '2025-12-31',
      flavorTags: ['베리 · 딸기'],
      cafe: { id: 'c2', city: '부산' },
    }),
    makeRecord({
      id: 'd',
      visitId: 'v3',
      visitedAt: '2025-12-01',
      cafe: { id: 'c3', country: 'JP', city: '교토' },
    }),
    makeRecord({
      id: 'e',
      visitId: 'v4',
      visitedAt: '2025-11-30',
      cafe: { id: 'c4', country: 'JP', city: '교토' },
    }),
  ]
  const s = homeSummary(records, today)

  test('이번 달 방문은 방문 단위로 세고, 해가 바뀌는 달 경계도 맞다', () => {
    expect(s.thisMonth).toBe(1)
    expect(s.lastMonth).toBe(2)
    expect(monthDiffText(s.thisMonth, s.lastMonth)).toBe('지난달보다 1번 적어요')
  })

  test('기록한 잔과 자세한 기록 수', () => {
    expect([s.drinks, s.detailed]).toEqual([5, 1])
  })

  test('나라별 방문한 도시 수와 매장 수', () => {
    expect(s.kr).toEqual({ cities: 2, cafes: 2 })
    expect(s.jp).toEqual({ cities: 1, cafes: 2 })
  })

  test('자주 고른 향미는 범주로 모으고, 한 잔에서는 한 번만 센다', () => {
    expect(s.topFlavor).toEqual({ label: '꽃', count: 2 })
  })

  test('지난달 대비 글자', () => {
    expect(monthDiffText(3, 1)).toBe('지난달보다 2번 많아요')
    expect(monthDiffText(2, 2)).toBe('지난달과 같아요')
  })
})

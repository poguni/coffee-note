import { describe, expect, test } from 'vitest'
import { beanState, fromStored, pickStars, scoreWord, toStored } from './score'

describe('종합 점수 (PRD E-01)', () => {
  test('0.5 단위 원두 점수는 1~10 정수로 저장한다', () => {
    expect(toStored(4.5)).toBe(9)
    expect(toStored(0.5)).toBe(1)
    expect(fromStored(10)).toBe(5)
  })

  test('누른 원두까지 채우고, 같은 원두를 다시 누르면 0.5점 낮아진다', () => {
    expect(pickStars(0, 4)).toBe(4)
    expect(pickStars(4, 4)).toBe(3.5)
    expect(pickStars(3.5, 4)).toBe(4)
    expect(pickStars(1, 1)).toBe(0.5)
  })

  test('0.5점은 밝은 반쪽 원두로 보인다', () => {
    expect(beanState(3.5, 3)).toBe('full')
    expect(beanState(3.5, 4)).toBe('half')
    expect(beanState(3.5, 5)).toBe('off')
  })

  test('평가어 (DESIGN.md 6.2)', () => {
    expect([0.5, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(scoreWord)).toEqual([
      '아쉬워요',
      '아쉬워요',
      '그저 그래요',
      '그저 그래요',
      '괜찮아요',
      '좋았어요',
      '좋았어요',
      '최고예요',
      '인생 커피!',
    ])
  })
})

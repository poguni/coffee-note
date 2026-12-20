import { describe, expect, test } from 'vitest'
import { fitSize, halvingSteps, photoPaths } from './photo'

describe('사진 줄이기 (PRD P-04)', () => {
  test('긴 변을 맞추고 키우지는 않는다', () => {
    expect(fitSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(fitSize(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })

  test('반씩 줄이다가 마지막에 맞춘다', () => {
    expect(halvingSteps(4000, 800)).toEqual([2000, 1000, 800])
    expect(halvingSteps(1200, 800)).toEqual([800])
  })

  test('저장 경로는 본인 폴더/방문/파일, 썸네일은 _thumb800', () => {
    expect(photoPaths('u1', 'v1', 'a', 'webp')).toEqual({
      full: 'u1/v1/a.webp',
      thumb: 'u1/v1/a_thumb800.webp',
    })
  })
})

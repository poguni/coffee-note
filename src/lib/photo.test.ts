import { describe, expect, test } from 'vitest'
import {
  PHOTO_QUALITY_SPECS,
  canvasMax,
  fitSize,
  halvingSteps,
  isPhotoQuality,
  photoPaths,
} from './photo'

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

describe('사진 화질', () => {
  test('4000×3000 사진: 기본 1600×1200, 중간 2000×1500, 원본은 그대로', () => {
    const size = (max: number | null) =>
      max === null ? { width: 4000, height: 3000 } : fitSize(4000, 3000, max)
    expect(size(PHOTO_QUALITY_SPECS.standard.max)).toEqual({ width: 1600, height: 1200 })
    expect(size(PHOTO_QUALITY_SPECS.medium.max)).toEqual({ width: 2000, height: 1500 })
    expect(PHOTO_QUALITY_SPECS.original.max).toBeNull()
    expect(halvingSteps(4000, 2000)).toEqual([2000])
  })

  test('기본 화질은 지금까지와 같은 1600px·500KB', () => {
    expect(PHOTO_QUALITY_SPECS.standard).toEqual({ max: 1600, bytes: 500 * 1024 })
  })

  test('원본을 다시 그릴 때는 캔버스 한도(약 16.7MP) 안으로만', () => {
    expect(canvasMax(4000, 3000)).toBe(4000)
    const max = canvasMax(8160, 6120) // 50MP
    const size = fitSize(8160, 6120, max)
    expect(size.width * size.height).toBeLessThanOrEqual(16_777_216)
  })

  test('알 수 없는 값은 화질이 아님', () => {
    expect(isPhotoQuality('medium')).toBe(true)
    expect(isPhotoQuality('high')).toBe(false)
    expect(isPhotoQuality(undefined)).toBe(false)
  })
})

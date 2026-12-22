import { expect, test } from 'vitest'
import { makeRecord } from '../../test/records'
import { tasteSummary } from './taste'

test('내 취향: 요약 수치, 향미·가공 방식 순위(많이 고른 순, 같으면 평균 점수 순)', () => {
  const t = tasteSummary([
    makeRecord({
      id: 'a',
      stars: 5,
      flavorTags: ['꽃 · 자스민', '꽃 · 장미'],
      bean: { process: 'washed' },
      isDetailed: true,
    }),
    makeRecord({ id: 'b', stars: 3, flavorTags: ['베리 · 딸기'], bean: { process: 'natural' } }),
    makeRecord({
      id: 'c',
      stars: 4,
      flavorTags: ['베리 · 딸기', '꽃 · 홍차'],
      bean: { process: 'washed' },
      cafe: { id: 'c2' },
    }),
  ])
  expect(t).toMatchObject({ drinks: 3, cafes: 2, avgStars: 4, detailed: 1 })
  expect(t.flavors).toEqual([
    { label: '꽃', count: 2, avgStars: 4.5 },
    { label: '베리', count: 2, avgStars: 3.5 },
  ])
  expect(t.processes).toEqual([
    { label: '워시드', count: 2, avgStars: 4.5 },
    { label: '내추럴', count: 1, avgStars: 3 },
  ])
})

import { expect, test } from 'vitest'
import { makeRecord } from '../../test/records'
import { profileSentence, tasteProfile } from './profile'

/** 30잔: 에티오피아 워시드 라이트(꽃·시트러스)에 높은 점수, 자주 마신 브라질 내추럴 다크(초콜릿)에 낮은 점수 */
const thirty = Array.from({ length: 30 }, (_, i) => {
  if (i < 12)
    return makeRecord({
      id: `a${i}`,
      stars: i < 10 ? 4.5 : 3.5,
      flavorTags: ['꽃 · 자스민', '꽃 · 장미', '시트러스 · 레몬'],
      bean: { origin_country: '에티오피아', process: 'washed', roast_level: 'light' },
    })
  if (i < 28)
    return makeRecord({
      id: `b${i}`,
      // 많이 마셔서 4점짜리도 여러 잔이지만 평균은 낮음
      stars: i < 24 ? 2.5 : 4,
      flavorTags: ['초콜릿·견과 · 땅콩'],
      bean: { origin_country: '브라질', process: 'natural', roast_level: 'dark' },
    })
  return makeRecord({ id: `c${i}`, stars: 5 }) // 원두·향미를 적지 않은 빠른 기록
})

test('취향 프로필: 30잔에서 높은 점수를 준 커피의 공통점을 찾고, 자주 마셨을 뿐인 것은 뺀다', () => {
  const p = tasteProfile(thirty)
  expect(p.liked).toBe(14)
  expect(p.traits).toEqual([
    { kind: 'origin', label: '에티오피아', liked: 10, of: 14, avgStars: 4.3 },
    { kind: 'process', label: '워시드', liked: 10, of: 14, avgStars: 4.3 },
    { kind: 'roast', label: '라이트', liked: 10, of: 14, avgStars: 4.3 },
    { kind: 'flavor', label: '꽃', liked: 10, of: 14, avgStars: 4.3 },
    { kind: 'flavor', label: '시트러스', liked: 10, of: 14, avgStars: 4.3 },
  ])
  expect(profileSentence(p.traits)).toBe(
    '에티오피아, 워시드, 라이트 로스팅 커피와 꽃, 시트러스 향미를 좋아해요.',
  )
})

test('취향 프로필: 근거가 3잔이 안 되면 말하지 않고, 일부 항목만 있어도 문장이 된다', () => {
  const washed = (id: string) => makeRecord({ id, stars: 4, bean: { process: 'washed' } })
  expect(tasteProfile([washed('a'), washed('b')])).toEqual({ liked: 2, traits: [] })
  const p = tasteProfile([washed('a'), washed('b'), washed('c')])
  expect(profileSentence(p.traits)).toBe('워시드 커피를 좋아해요.')
  // 한 산지만 마셨고 대부분 낮은 점수면, 전체 평균과 같아도 좋아한다고 하지 않음
  const brazil = Array.from({ length: 20 }, (_, i) =>
    makeRecord({ id: String(i), stars: i < 3 ? 4 : 2, bean: { origin_country: '브라질' } }),
  )
  expect(tasteProfile(brazil)).toEqual({ liked: 3, traits: [] })
  // 공통점이 없음, 기타 가공은 취향으로 말하지 않음
  const mixed = ['washed', 'natural', 'other', 'other'].map((process, i) =>
    makeRecord({ id: String(i), stars: 5, bean: { process, origin_country: `나라${i}` } }),
  )
  expect(profileSentence(tasteProfile(mixed).traits)).toBeNull()
})

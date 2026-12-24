import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { averageIntensity, ratedAxes } from './radar'
import { RadarChart } from './RadarChart'

test('평균 강도: 그 항목을 평가한 잔만 평균 낸다', () => {
  expect(averageIntensity([{ body: 2, acidity: 5 }, { body: 5 }, { body: 4 }, {}])).toEqual({
    acidity: 5,
    body: 3.7,
  })
  expect(ratedAxes({ body: 2, acidity: 5, milk: 3 })).toBe(2)
})

test('맛 레이더: 평가한 항목만 잇고, 겹친 두 잔의 값을 글자로도 알려 준다', () => {
  const { container } = render(
    <RadarChart
      main={{ name: '이 잔', values: { aroma: 5, acidity: 4, body: 2 } }}
      compare={{ name: '내 평균', values: { aroma: 3, acidity: 3, sweetness: 3.5, body: 4 } }}
    />,
  )
  expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
    '맛 레이더. 이 잔: 향 5, 산미 4, 바디 2. 내 평균: 향 3, 산미 3, 단맛 3.5, 바디 4',
  )
  // 비워 둔 항목(단맛 등)은 0점으로 그리지 않음: 꼭짓점 3개 + 4개
  expect(container.querySelectorAll('circle')).toHaveLength(7)
  // 향 5는 맨 위(가운데 x, 반지름 끝)
  expect(container.querySelector('circle')).toHaveAttribute('cy', '46')
})

import { INTENSITY_KEYS } from '../../content/evalItems'

export type Intensity = Record<string, number>

/** 레이더를 그리려면 필요한 평가한 항목 수 (이보다 적으면 면이 되지 않음) */
export const MIN_AXES = 3

/** 평가한 강도 항목 수 */
export function ratedAxes(values: Intensity): number {
  return INTENSITY_KEYS.filter((k) => typeof values[k] === 'number').length
}

/** 중심에서 항목 i 방향으로 d만큼 떨어진 점 (향이 위, 시계 방향) */
export function axisPoint(i: number, d: number, cx: number, cy: number): [number, number] {
  const a = -Math.PI / 2 + (i * Math.PI) / 3
  return [cx + d * Math.cos(a), cy + d * Math.sin(a)]
}

/** 여러 잔의 항목별 평균 강도 (그 항목을 평가한 잔만, 소수 첫째 자리까지) */
export function averageIntensity(list: Intensity[]): Intensity {
  return Object.fromEntries(
    INTENSITY_KEYS.flatMap((k) => {
      const values = list.map((v) => v[k]).filter((v) => typeof v === 'number')
      if (values.length === 0) return []
      return [[k, Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10]]
    }),
  )
}

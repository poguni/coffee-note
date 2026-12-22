/**
 * 종합 점수 (PRD E-01, DESIGN.md 6.2)
 * 화면에서는 원두 5개 · 0.5 단위(0.5~5), DB에는 그 2배인 1~10 정수로 저장합니다.
 */
export type Stars = number

export const MAX_STARS = 5

export function toStored(stars: Stars): number {
  return Math.round(stars * 2)
}

export function fromStored(value: number): Stars {
  return value / 2
}

/** 점수 아래 한 줄 평가어 */
export function scoreWord(stars: Stars): string {
  if (stars <= 0) return ''
  if (stars <= 1.5) return '아쉬워요'
  if (stars <= 2.5) return '그저 그래요'
  if (stars < 3.5) return '괜찮아요'
  if (stars <= 4) return '좋았어요'
  if (stars < 5) return '최고예요'
  return '인생 커피!'
}

/** 원두 j번째를 눌렀을 때의 새 점수: 누른 원두까지 채우고, 같은 원두를 다시 누르면 0.5점 낮춥니다 */
export function pickStars(current: Stars, bean: number): Stars {
  return current === bean ? bean - 0.5 : bean
}

/** 원두 j번째의 상태 */
export function beanState(stars: Stars, bean: number): 'full' | 'half' | 'off' {
  if (bean <= stars) return 'full'
  if (bean - 0.5 === stars) return 'half'
  return 'off'
}

export function formatStars(stars: Stars): string {
  return stars.toFixed(1)
}

/** 평균 점수 (소수 첫째 자리까지). 점수가 없으면 null */
export function average(values: Stars[]): number | null {
  if (values.length === 0) return null
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
}

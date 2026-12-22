/** 날짜 문자열(YYYY-MM-DD)은 기기 시간대 기준 날짜로 다룹니다 */

export function todayISO(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m, d }
}

/** 카드용 짧은 날짜: 2026.12.14 (여러 해의 기록을 구분하도록 연도까지, 2026-12-22 사용자 요청) */
export function shortDate(iso: string): string {
  const { y, m, d } = parts(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${y}.${pad(m)}.${pad(d)}`
}

/** 2026년 12월 14일 */
export function longDate(iso: string): string {
  const { y, m, d } = parts(iso)
  return `${y}년 ${m}월 ${d}일`
}

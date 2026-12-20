/** 날짜 문자열(YYYY-MM-DD)은 기기 시간대 기준 날짜로 다룹니다 */

export function todayISO(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m, d }
}

/** 카드용 짧은 날짜: 12.14 */
export function shortDate(iso: string): string {
  const { m, d } = parts(iso)
  return `${m}.${String(d).padStart(2, '0')}`
}

/** 12월 14일 */
export function longDate(iso: string): string {
  const { m, d } = parts(iso)
  return `${m}월 ${d}일`
}

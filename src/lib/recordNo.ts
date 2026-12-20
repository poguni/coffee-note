/** 기록 번호 (DESIGN.md 4.4): 매장 국가코드-네 자리 순번. 예: KR-0042 */
export function recordNo(country: string, seq: number): string {
  return `${country}-${String(seq).padStart(4, '0')}`
}

/** 여정선 색은 테마 토큰에서 읽습니다 (지도 서비스는 CSS 변수를 받지 못함) */
export function journeyColor(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--cn-journey').trim()
}

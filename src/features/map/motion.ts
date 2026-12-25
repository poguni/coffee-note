/** 움직임 줄이기 설정 (지도 이동을 미끄러지지 않고 바로 옮길 때, DESIGN.md 9장) */
export function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** 지도 아래에 생긴 내용이 화면에 들어올 만큼만 스크롤합니다 */
export function revealBelowMap(el: HTMLElement) {
  el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })
}

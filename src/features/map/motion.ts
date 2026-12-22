/** 움직임 줄이기 설정 (지도 이동을 미끄러지지 않고 바로 옮길 때, DESIGN.md 9장) */
export function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

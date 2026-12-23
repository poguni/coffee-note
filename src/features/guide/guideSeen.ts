const KEY = 'cn-guide-seen'

/** 이 기기에서 처음 시음 가이드를 봤는지. 저장소를 쓸 수 없으면 본 것으로 봅니다 (열 때마다 뜨지 않게) */
export function guideSeen(): boolean {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return true
  }
}

export function markGuideSeen(): void {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    // 저장하지 못해도 가이드를 보는 데는 문제가 없습니다
  }
}

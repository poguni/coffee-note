export const THEMES = ['roastery', 'lab', 'kissaten'] as const
export type Theme = (typeof THEMES)[number]

export const DEFAULT_THEME: Theme = 'roastery'
export const THEME_STORAGE_KEY = 'cn-theme'

/** 테마 이름과 한 줄 설명 (DESIGN.md 10장) */
export const THEME_INFO: Record<Theme, { name: string; description: string }> = {
  roastery: { name: '로스터리 크래프트', description: '원두와 도구를 그린 따뜻한 크래프트지' },
  lab: { name: '브루 랩 노트', description: '맛을 실험처럼 기록하는 연구 노트' },
  kissaten: { name: '킷사텐 패스포트', description: '한일 카페 여정을 담은 밤의 여권' },
}

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}

/** 저장된 테마를 읽습니다. 값이 없거나 잘못되었으면 기본 테마를 씁니다. */
export function readStoredTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    return isTheme(saved) ? saved : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

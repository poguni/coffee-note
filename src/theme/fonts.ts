import type { Theme } from './themes'

// 현재 테마의 글꼴만, 쓰는 굵기만 불러옵니다 (DESIGN.md 3.2)
const FONT_FAMILIES: Record<Theme, string[]> = {
  roastery: ['Gowun+Batang:wght@400;700', 'Gowun+Dodum', 'Nanum+Pen+Script'],
  lab: ['IBM+Plex+Sans+KR:wght@400;500;700', 'IBM+Plex+Mono:wght@400;600'],
  kissaten: ['Hahmlet:wght@600;800', 'Noto+Sans+KR:wght@400;500;700', 'Noto+Serif+JP:wght@500;700'],
}

export function fontHref(theme: Theme): string {
  const families = FONT_FAMILIES[theme].map((f) => `family=${f}`).join('&')
  return `https://fonts.googleapis.com/css2?${families}&display=swap`
}

/** 테마 글꼴 스타일시트를 한 번만 추가합니다. 이미 불러온 테마는 다시 받지 않습니다. */
export function loadThemeFonts(theme: Theme): void {
  if (document.head.querySelector(`link[data-font-theme="${theme}"]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = fontHref(theme)
  // CORS로 받아야 서비스 워커가 내용을 확인하고 저장할 수 있습니다 (인터넷 없이도 테마 글꼴)
  link.crossOrigin = 'anonymous'
  link.dataset.fontTheme = theme
  document.head.appendChild(link)
}

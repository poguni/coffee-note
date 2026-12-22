// 앱 아이콘 PNG 만들기 (PWA, 구현 계획 5-1): public/favicon.svg의 원두 그림을 크롬으로 그려 저장합니다.
// 실행: node scripts/build-icons.mjs  (그림을 바꿀 때만 다시 실행, 결과는 public/icons에 커밋)
import { chromium } from '@playwright/test'

const BG = '#2A1C14'
const BEAN = `<ellipse cx="12" cy="12" rx="6" ry="8.5" transform="rotate(35 12 12)" fill="#B5532A" stroke="#F3E6CF" stroke-width="1.2"/><path d="M9 7.2C12.8 9.8 10.7 13.6 15 16.6" fill="none" stroke="#F3E6CF" stroke-width="1.2"/>`

/** rounded: 둥근 모서리(일반 아이콘), scale: 원두 크기(마스커블은 안전 영역 안에 작게) */
function svg(size, { rounded, scale }) {
  const pad = (24 - 24 * scale) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
<rect width="24" height="24" rx="${rounded ? 5 : 0}" fill="${BG}"/>
<g transform="translate(${pad} ${pad}) scale(${scale})">${BEAN}</g></svg>`
}

const ICONS = [
  ['icon-192.png', 192, { rounded: true, scale: 1 }],
  ['icon-512.png', 512, { rounded: true, scale: 1 }],
  // 마스커블: 바탕을 꽉 채우고 원두를 가운데 80% 안전 영역 안에
  ['icon-maskable-512.png', 512, { rounded: false, scale: 0.72 }],
  // iOS 홈 화면: 모서리는 기기가 둥글게 자르므로 꽉 채움
  ['apple-touch-icon.png', 180, { rounded: false, scale: 0.86 }],
]

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const [name, size, opts] of ICONS) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg(size, opts)}</body></html>`,
  )
  await page.locator('svg').screenshot({ path: `public/icons/${name}`, omitBackground: true })
  console.log('만듦', name)
}
await browser.close()

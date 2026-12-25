// 앱 아이콘 만들기 (PWA, 구현 계획 5-1): 수첩 표지 위의 커피 잔을 크롬으로 그려 PNG와 favicon.svg로 저장합니다.
// 실행: node scripts/build-icons.mjs  (그림을 바꿀 때만 다시 실행, 결과는 public에 커밋)
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const CREAM = '#FBF3E2'
const PIN = '#2B7A87'

/** 김이 나는 커피 잔과 원두가 든 지도 핀 */
const CUP = `<g fill="none" stroke="${CREAM}" stroke-width="26" stroke-linecap="round"><path d="M192 126C164 98 216 74 192 40"/><path d="M282 126C254 98 306 74 282 40"/></g>
<path d="M376 238h22a57 57 0 0 1 0 114h-44" fill="none" stroke="${CREAM}" stroke-width="38"/>
<path d="M78 196h318v122c0 92-60 146-159 146S78 410 78 318z" fill="${CREAM}"/>
<ellipse cx="237" cy="196" rx="159" ry="38" fill="${CREAM}"/>
<ellipse cx="237" cy="197" rx="137" ry="24" fill="#3A1D10"/>
<path d="M237 442c-46-52-70-82-70-118a70 70 0 0 1 140 0c0 36-24 66-70 118z" fill="${PIN}"/>
<g transform="rotate(35 237 324)"><ellipse cx="237" cy="324" rx="28" ry="39" fill="${CREAM}"/><path d="M237 284c-16 24 16 56 0 80" fill="none" stroke="${PIN}" stroke-width="10"/></g>`

/**
 * 아이콘 사각형 전체가 수첩 표지입니다.
 * radius: 둥근 모서리, spine: 책등 너비, ribbon: 책갈피 왼쪽 위치, scale: 잔 크기
 */
function svg({ radius = 0, spine = 46, ribbon = 402, scale = 1 }) {
  const cup =
    scale === 1
      ? CUP
      : `<g transform="translate(256 256) scale(${scale}) translate(-266 -252)">${CUP}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<clipPath id="c"><rect width="512" height="512" rx="${radius}"/></clipPath>
<g clip-path="url(#c)"><rect width="512" height="512" fill="#7A4124"/>
<rect width="${spine}" height="512" fill="#4C2817"/>
<path d="M${ribbon} 0h60v112l-30-26-30 26z" fill="#E0A92E"/>
${cup}</g></svg>
`
}

const ICONS = [
  ['icon-192.png', 192, { radius: 107 }],
  ['icon-512.png', 512, { radius: 107 }],
  // 마스커블: 바탕을 꽉 채우고 잔은 가운데 80% 안전 영역(원) 안에
  ['icon-maskable-512.png', 512, { spine: 74, ribbon: 362, scale: 0.86 }],
  // iOS 홈 화면: 모서리는 기기가 둥글게 자르므로 꽉 채움
  ['apple-touch-icon.png', 180, {}],
]

writeFileSync('public/favicon.svg', svg({ radius: 107 }))

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const [name, size, opts] of ICONS) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<html><style>svg{display:block;width:100vw;height:100vh}</style><body style="margin:0;background:transparent">${svg(opts)}</body></html>`,
  )
  await page.locator('svg').screenshot({ path: `public/icons/${name}`, omitBackground: true })
  console.log('만듦', name)
}
await browser.close()

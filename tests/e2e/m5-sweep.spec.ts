import AxeBuilder from '@axe-core/playwright'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import type { Page } from '@playwright/test'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

/** 한 화면 점검: 불러오기·움직임이 끝난 뒤 가로 스크롤, 누르는 영역, axe */
async function check(page: Page, path: string, ready: string) {
  await page.goto(path)
  await expect(page.locator(ready).first()).toBeVisible()
  // 불러오는 중 안내가 사라질 때까지
  await expect(page.getByText(/불러오는 중|준비하는 중|펼치는 중/)).toHaveCount(0)
  // 대화상자가 올라오는 움직임이 끝난 뒤에 글자 대비를 잽니다 (움직이는 중에는 반투명)
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, `${path} 가로 스크롤`).toBeLessThanOrEqual(0)
  // 누르는 영역 44px (DESIGN.md 8장): 보이는 버튼의 너비·높이.
  // ::before로 누르는 영역을 넓힌 버튼(도움말 ⓘ)은 넓힌 크기로, 문장 속 글자 버튼(용어)은 제외합니다
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, [role="tab"], [role="radio"]')]
      .filter((el) => el.offsetParent !== null && !el.closest('[aria-hidden="true"]'))
      .filter((el) => getComputedStyle(el).display !== 'inline')
      .map((el) => {
        const r = el.getBoundingClientRect()
        const b = getComputedStyle(el, '::before')
        const out = (v: string) =>
          b.content !== 'none' && b.position === 'absolute' ? Math.max(0, -parseFloat(v) || 0) : 0
        return {
          el,
          w: r.width + out(b.left) + out(b.right),
          h: r.height + out(b.top) + out(b.bottom),
        }
      })
      .filter(({ w, h }) => w > 0 && (w < 43.5 || h < 43.5))
      .map(
        ({ el, w, h }) =>
          `${el.getAttribute('aria-label') ?? el.textContent?.trim()} ${Math.round(w)}×${Math.round(h)}`,
      ),
  )
  expect(small, `${path} 누르는 영역 44px`).toEqual([])
  const violations = await new AxeBuilder({ page })
    .analyze()
    .then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`))
  expect(violations, `${path} 접근성`).toEqual([])
}

/**
 * 반응형·접근성 점검 (구현 계획 5-3·5-4): 모든 화면 × 세 테마 × 세 너비(테스트 프로젝트).
 * 가로 스크롤이 생기지 않고, axe 위반(글자 대비 포함)이 없는지 확인합니다.
 */
for (const theme of ['roastery', 'lab', 'kissaten']) {
  test(`모든 화면: 가로 스크롤 없음, 접근성 위반 없음 (${theme})`, async ({ page }) => {
    test.setTimeout(120_000)
    const db = emptyDb()
    const bean = insertRow(db, 'cn_beans', {
      name: '구지 함벨라',
      process: 'washed',
      origin_country: '에티오피아',
      roaster_notes: ['자스민', '레몬', '홍차', '땅콩'],
    })
    const kr = seedRecord(db, {
      visit: { is_detailed: true },
      drink: {
        bean_id: bean.id,
        flavor_tags: ['꽃 · 자스민'],
        blind_tags: ['꽃 · 자스민'],
        intensity: { body: 3 },
      },
      // 대표 사진이 있는 카드(기록 카드·지도 카드)도 함께 점검합니다
      photos: [
        {
          kind: 'drink',
          storage_path: 'u/v/a.webp',
          thumb_path: 'u/v/a_thumb800.webp',
          is_cover: true,
          sort_order: 0,
        },
      ],
    })
    seedRecord(db, {
      cafe: {
        name: '喫茶ソワレ',
        name_alias: '소와레',
        country: 'JP',
        city: '교토',
        city_en: 'KYOTO',
        district: '真町',
        address: null,
        road_address: null,
        building_name: null,
        provider: 'google',
        provider_place_id: 'ChIJ-soiree',
        lat: 35.0037,
        lng: 135.7697,
        coords_fetched_at: new Date().toISOString(),
      },
      visit: { visited_at: '2024-01-15' },
      drink: { name: '젤리 소다', drink_type: 'signature', brew_method: null, bean_id: bean.id },
    })
    insertRow(db, 'cn_cafes', {
      name: '전주 카페',
      country: 'KR',
      city: '전주',
      provider: 'kakao',
      provider_place_id: '9',
      lat: 35.8,
      lng: 127.1,
      is_wishlist: true,
    })
    insertRow(db, 'cn_bean_purchases', {
      cafe_id: kr.cafeId,
      name: '구지 함벨라',
      price: 18000,
      currency: 'KRW',
      weight_g: 200,
      roasted_on: '2026-12-10',
      memo: '핸드드립용',
    })
    const collection = insertRow(db, 'cn_collections', { name: '성수동' })
    insertRow(db, 'cn_collection_cafes', { collection_id: collection.id, cafe_id: kr.cafeId })
    await setStoredTheme(page, theme)
    await loginAsFake(
      page,
      { theme, beginner_mode: true, default_country: 'KR', help_counts: { body: 3, washed: 2 } },
      { db },
    )

    const screens: [string, string][] = [
      ['/', 'main'],
      ['/map?tab=kr', 'main'],
      ['/map?tab=jp', 'main'],
      ['/records', 'main'],
      [`/cafes/${kr.cafeId}`, 'main'],
      [`/drinks/${kr.drinkId}`, 'main'],
      [`/beans/${bean.id}`, 'main'],
      [`/visits/${kr.visitId}/edit?drink=${kr.drinkId}`, 'main'],
      ['/wishlist', 'main'],
      ['/wishlist?country=KR&region=서울&stars=4.0', 'main'],
      ['/wishlist/recommend', 'main'],
      ['/glossary', 'main'],
      ['/taste', 'main'],
      ['/taste/recap', 'main'],
      ['/taste/badges', 'main'],
      ['/purchases', 'main'],
      ['/collections', 'main'],
      [`/collections/${collection.id}`, 'main'],
      ['/settings', 'main'],
      ['/new', 'dialog[open]'],
      [`/drinks/${kr.drinkId}/edit`, 'dialog[open]'],
      ['/glossary/body', 'main'],
      ['/no-such-page', 'main'],
    ]
    for (const [path, ready] of screens) await check(page, path, ready)
  })
}

for (const theme of ['roastery', 'lab', 'kissaten']) {
  test(`로그인 전 화면: 가로 스크롤 없음, 접근성 위반 없음 (${theme})`, async ({ page }) => {
    await setStoredTheme(page, theme)
    for (const [path, ready] of [
      ['/login', 'main'],
      ['/reset-password', 'main'],
      ['/update-password', 'main'],
      ['/glossary', 'main'],
    ] as const)
      await check(page, path, ready)
  })
}

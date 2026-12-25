import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { emptyDb, insertRow } from './fakeDb'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

function sixWishes() {
  const db = emptyDb()
  const add = (name: string, address: string, city: string, district: string) =>
    insertRow(db, 'cn_cafes', {
      name,
      address,
      city,
      district,
      country: 'KR',
      provider: 'kakao',
      provider_place_id: name,
      lat: 37.5,
      lng: 126.9,
      is_wishlist: true,
    })
  add('스틸바이트', '서울 영등포구 문래동1가 58-22', '서울', '문래')
  add('영도 브루바', '부산 영도구 봉래동2가 1', '부산', '봉래')
  add('패스드', '서울 영등포구 문래동1가 72-12', '서울', '문래')
  add('필그림커피', '서울 영등포구 영등포동 631-48', '서울', '영등포')
  insertRow(db, 'cn_cafes', {
    name: '喫茶ソワレ',
    name_alias: '소와레',
    country: 'JP',
    city: '교토',
    district: '真町',
    provider: 'google',
    provider_place_id: 'ChIJ-soiree',
    coords_fetched_at: new Date().toISOString(),
    lat: 35,
    lng: 135.7,
    is_wishlist: true,
  })
  return db
}

const names = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 })
const region = (page: Page, name: string) =>
  page.getByRole('group', { name: / 지역$/ }).getByRole('button', { name })
/** 끄는 동안 저절로 스크롤되지 않게 목록을 화면 위쪽으로 올립니다. 줄 높이가 바뀌지 않게 글꼴을 먼저 기다립니다 */
const toTop = (handle: Locator) =>
  handle.evaluate(async (el) => {
    await document.fonts.ready
    el.scrollIntoView({ block: 'start' })
  })

test.describe('가 보고 싶은 카페: 지역·별점·다녀온 표시·순서', () => {
  for (const theme of ['roastery', 'lab', 'kissaten'])
    test(`지역 탭으로 거르고, 별점과 다녀온 표시를 남긴다 (${theme})`, async ({ page }) => {
      const db = sixWishes()
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' }, { db })
      await page.goto('/wishlist')
      await expect(names(page)).toHaveText(['스틸바이트', '영도 브루바', '패스드', '필그림커피'])
      const first = page.getByRole('main').getByRole('listitem').first()
      await expect(first).toContainText('서울 영등포구 문래동')

      await first.getByRole('button', { name: '스틸바이트 별점 넣기' }).click()
      const input = page.getByRole('textbox', { name: '스틸바이트 별점 (0~5)' })
      await expect(input).toBeFocused()
      await input.fill('7')
      await input.press('Enter')
      await expect(page.getByRole('alert')).toContainText('0부터 5까지')
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
      await input.fill('4.7')
      await input.press('Enter')
      const rating = first.getByRole('button', { name: '스틸바이트 별점 4.7 고치기' })
      await expect(rating).toBeFocused()
      const visited = first.getByRole('button', { name: '다녀왔어요, 스틸바이트' })
      await visited.click()
      await expect(visited).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(() => db.cn_cafes[0].wish_visited).toBe(true)
      expect(db.cn_cafes[0]).toMatchObject({ wish_rating: 4.7, is_wishlist: true })
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])

      await region(page, '부산').click()
      await expect(names(page)).toHaveText(['영도 브루바'])
      await page.reload()
      await expect(names(page)).toHaveText(['영도 브루바'])
      await region(page, '강원도').click()
      await expect(page.getByText('강원도에는 아직 담아 둔 카페가 없어요.')).toBeVisible()
      await page.getByRole('button', { name: /^일본/ }).first().click()
      await expect(names(page)).toHaveText(['喫茶ソワレ'])
      await region(page, '교토').click()
      await expect(page.getByRole('main')).toContainText('소와레 · 교토 真町')
      await region(page, '일본 전체').click()
      await expect(names(page)).toHaveCount(1)
    })

  test('서울은 구로, 어디서나 별점과 방문으로 거른다', async ({ page }) => {
    const db = sixWishes()
    // 스틸바이트 4.7 / 영도 브루바 없음 / 패스드 4.0, 다녀옴 / 필그림커피 3.4
    Object.assign(db.cn_cafes[0], { wish_rating: 4.7 })
    Object.assign(db.cn_cafes[2], { wish_rating: 4, wish_visited: true })
    Object.assign(db.cn_cafes[3], { wish_rating: 3.4 })
    Object.assign(db.cn_cafes[3], { address: '서울 성동구 성수동1가 1', district: '성수' })
    await loginAsFake(page, undefined, { db })
    await page.goto('/wishlist')
    const filters = page.getByRole('group', { name: '필터' })
    const stars = filters.getByLabel('별점')
    const visit = filters.getByLabel('방문')
    await expect(names(page)).toHaveCount(4)
    await expect(filters.getByLabel('구', { exact: true })).toHaveCount(0)

    await region(page, '서울').click()
    const gu = filters.getByLabel('구', { exact: true })
    await expect(gu.getByRole('option')).toHaveCount(26)
    await gu.selectOption({ label: '영등포구 (2)' })
    await expect(names(page)).toHaveText(['스틸바이트', '패스드'])
    await stars.selectOption('4.5 이상')
    await expect(names(page)).toHaveText(['스틸바이트'])
    await page.reload()
    await expect(names(page)).toHaveText(['스틸바이트'])
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
    // 경계 값도 들어감
    await stars.selectOption('4.0 이상')
    await expect(names(page)).toHaveText(['스틸바이트', '패스드'])
    await gu.selectOption('강남구')
    await expect(page.getByText('조건에 맞는 카페가 없어요.')).toBeVisible()

    // 다른 지역으로 가면 구만 풀림
    await region(page, '한국 전체').click()
    await expect(names(page)).toHaveText(['스틸바이트', '패스드'])
    await visit.selectOption('다녀온 곳')
    await expect(names(page)).toHaveText(['패스드'])
    await page.getByRole('button', { name: '필터 지우기' }).click()
    await expect(names(page)).toHaveCount(4)
    await expect(page.getByRole('status').filter({ hasText: '4곳' })).toBeFocused()

    // 다녀왔어요를 누르면 '아직 안 간 곳'에서 빠지고, 초점은 매장 수로
    await visit.selectOption('아직 안 간 곳')
    await expect(names(page)).toHaveText(['스틸바이트', '영도 브루바', '필그림커피'])
    await page.getByRole('button', { name: '다녀왔어요, 영도 브루바' }).click()
    await expect(names(page)).toHaveText(['스틸바이트', '필그림커피'])
    await expect(page.getByRole('status').filter({ hasText: '2곳' })).toBeFocused()

    // 거른 채 옮겨도 가려진 매장의 자리는 그대로
    await page.getByRole('button', { name: '필그림커피 순서 바꾸기' }).press('ArrowUp')
    await expect(names(page)).toHaveText(['필그림커피', '스틸바이트'])
    await page.getByRole('button', { name: '필터 지우기' }).click()
    await expect(names(page)).toHaveText(['필그림커피', '영도 브루바', '패스드', '스틸바이트'])
  })

  test('끌어서, 또는 방향키로 순서를 바꾸면 저장되고 다른 지역의 자리는 그대로다', async ({
    page,
  }) => {
    const db = sixWishes()
    await loginAsFake(page, undefined, { db })
    await page.goto('/wishlist?country=KR&region=서울')
    await expect(names(page)).toHaveText(['스틸바이트', '패스드', '필그림커피'])
    const handle = (name: string) => page.getByRole('button', { name: `${name} 순서 바꾸기` })
    // 끌기: 첫 줄을 맨 아래로
    await toTop(handle('스틸바이트'))
    const from = (await handle('스틸바이트').boundingBox())!
    const last = (await handle('필그림커피').boundingBox())!
    await page.mouse.move(from.x + 20, from.y + 20)
    await page.mouse.down()
    await page.mouse.move(from.x + 20, from.y + 60, { steps: 4 })
    await page.mouse.move(from.x + 20, last.y + 30, { steps: 8 })
    await page.mouse.up()
    await expect(names(page)).toHaveText(['패스드', '필그림커피', '스틸바이트'])

    // 방향키: 이어서 두 번 (초점 유지)
    await handle('스틸바이트').focus()
    await page.keyboard.press('ArrowUp')
    await expect(names(page)).toHaveText(['패스드', '스틸바이트', '필그림커피'])
    await expect(handle('스틸바이트')).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(names(page)).toHaveText(['스틸바이트', '패스드', '필그림커피'])
    await page.keyboard.press('ArrowDown')
    await expect(names(page)).toHaveText(['패스드', '스틸바이트', '필그림커피'])

    await region(page, '한국 전체').click()
    await expect(names(page)).toHaveText(['패스드', '영도 브루바', '스틸바이트', '필그림커피'])
    await expect
      .poll(() => db.cn_cafes.filter((c) => c.country === 'KR').map((c) => c.wish_order))
      .toEqual([3, 2, 1, 4])
    await page.reload()
    await expect(names(page)).toHaveText(['패스드', '영도 브루바', '스틸바이트', '필그림커피'])
  })

  test('저장하지 못하면 알리고 원래대로 돌린다', async ({ page }) => {
    const db = sixWishes()
    await loginAsFake(page, undefined, { db })
    await page.goto('/wishlist')
    await expect(names(page)).toHaveCount(4)
    db.failOn = { table: 'cn_cafes', method: 'PATCH' }
    await page.getByRole('button', { name: '패스드 순서 바꾸기' }).press('ArrowUp')
    await expect(page.getByRole('alert')).toContainText('저장하지 못했어요')
    await expect(names(page)).toHaveText(['스틸바이트', '영도 브루바', '패스드', '필그림커피'])
  })
})

test('여러 번 옮기는 사이 하나가 저장되지 않아도 마지막 순서가 온전히 남는다', async ({ page }) => {
  const db = sixWishes()
  await loginAsFake(page, undefined, { db })
  await page.goto('/wishlist')
  await expect(names(page)).toHaveCount(4)
  db.failOn = { table: 'cn_cafes', method: 'PATCH', nth: 2 }
  // 저장을 늦춰, 첫 저장이 끝나기 전에 두 번째로 옮깁니다
  await page.route('**/rest/v1/cn_cafes*', async (route) => {
    if (route.request().method() === 'PATCH') await new Promise((r) => setTimeout(r, 500))
    await route.fallback()
  })
  await page.getByRole('button', { name: '패스드 순서 바꾸기' }).focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('alert')).toContainText('저장하지 못했어요')
  await expect(names(page)).toHaveText(['패스드', '스틸바이트', '영도 브루바', '필그림커피'])
  await expect
    .poll(() => db.cn_cafes.filter((c) => c.country === 'KR').map((c) => c.wish_order))
    .toEqual([2, 3, 1, 4])
})

test.describe('터치', () => {
  test.use({ hasTouch: true })
  test('손가락으로 손잡이를 끌어도 순서가 바뀐다', async ({ page }) => {
    const db = sixWishes()
    await loginAsFake(page, undefined, { db })
    await page.goto('/wishlist?country=KR&region=서울')
    const box = (name: string) =>
      page.getByRole('button', { name: `${name} 순서 바꾸기` }).boundingBox()
    await toTop(page.getByRole('button', { name: '스틸바이트 순서 바꾸기' }))
    const a = (await box('스틸바이트'))!
    const b = (await box('패스드'))!
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: y === undefined ? [] : [{ x: a.x + 20, y }],
      })
    await touch('touchStart', a.y + 20)
    for (let i = 1; i <= 6; i += 1) await touch('touchMove', a.y + 20 + ((b.y - a.y) * i) / 6)
    await touch('touchEnd')
    await expect(names(page)).toHaveText(['패스드', '스틸바이트', '필그림커피'])
  })
})

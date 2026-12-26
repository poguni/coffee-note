import AxeBuilder from '@axe-core/playwright'
import type { BrowserContext, Page } from '@playwright/test'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

const TOKYO = { latitude: 35.68, longitude: 139.76 }
const SEOUL = { latitude: 37.56, longitude: 126.98 }

async function standAt(context: BrowserContext, at: typeof TOKYO) {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation(at)
}
/** 이미 켜 둔 기기 */
const turnedOn = (page: Page) =>
  page.addInitScript(() => localStorage.setItem('cn-here-country', '1'))
const toggle = (page: Page) => page.getByRole('switch', { name: '현재 위치로 나라 고르기' })
const mapTab = (page: Page, name: RegExp) => page.getByRole('tab', { name })

async function openPicker(page: Page) {
  await page.goto('/new')
  await page.getByRole('button', { name: /매장 찾기/ }).click()
}

test.describe('M10 현재 위치로 나라 고르기', () => {
  test('설정에서 켜면 일본에서는 매장 찾기와 지도가 일본으로 열리고, 끄면 돌아온다', async ({
    page,
    context,
  }) => {
    await standAt(context, TOKYO)
    const server = await loginAsFake(page)
    await openPicker(page)
    await expect(page.getByRole('radio', { name: /한국/ })).toBeChecked()

    await page.goto('/settings')
    await expect(toggle(page)).toHaveAttribute('aria-checked', 'false')
    await toggle(page).click()
    await expect(page.getByText('켰어요. 지금 있는 나라는 일본이에요.')).toBeVisible()
    await expect(toggle(page)).toHaveAttribute('aria-checked', 'true')

    await openPicker(page)
    await expect(page.getByRole('radio', { name: /일본/ })).toBeChecked()
    await page.getByRole('radio', { name: /한국/ }).check()
    await expect(page.getByRole('radio', { name: /한국/ })).toBeChecked()
    await page.goto('/map')
    await expect(mapTab(page, /일본/)).toHaveAttribute('aria-selected', 'true')
    // 앱이 고른 나라와 탭은 계정에 저장하지 않습니다
    expect(server.settings).toMatchObject({ default_country: 'KR' })
    expect(server.settings?.last_map_tab).toBeUndefined()

    await page.goto('/settings')
    await toggle(page).click()
    await expect(toggle(page)).toHaveAttribute('aria-checked', 'false')
    await page.goto('/map')
    await expect(mapTab(page, /한국/)).toHaveAttribute('aria-selected', 'true')
  })

  test('한국에 있으면 매장은 한국에서 찾고, 지도와 가 보고 싶은 카페는 고르던 나라 그대로다', async ({
    page,
    context,
  }) => {
    await standAt(context, SEOUL)
    await turnedOn(page)
    await loginAsFake(page, {
      theme: 'roastery',
      beginner_mode: true,
      default_country: 'JP',
      last_map_tab: 'jp',
    })
    await openPicker(page)
    await expect(page.getByRole('radio', { name: /한국/ })).toBeChecked()
    await page.goto('/map')
    await expect(mapTab(page, /일본/)).toHaveAttribute('aria-selected', 'true')
    await page.goto('/wishlist')
    await page
      .getByRole('button', { name: /매장 찾아 담기/ })
      .first()
      .click()
    await expect(page.getByRole('radio', { name: /일본/ })).toBeChecked()
  })

  test('찾기 시작한 뒤에 위치가 와도 나라를 바꾸지 않는다', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (ok) => {
        ;(window as unknown as { answer: () => void }).answer = () =>
          ok({ coords: { latitude: 35.68, longitude: 139.76 } } as GeolocationPosition)
      }
    })
    await turnedOn(page)
    await loginAsFake(page)
    await openPicker(page)
    await page.getByRole('searchbox').fill('성수')
    await page.evaluate('window.answer()')
    await page.waitForTimeout(300)
    await expect(page.getByRole('radio', { name: /한국/ })).toBeChecked()
  })

  test('위치를 막았으면 켜지 않고 이유를 알리고, 답이 없어도 지도는 열린다', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_ok, fail) => {
        if (location.pathname === '/settings')
          fail?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError)
      }
    })
    await loginAsFake(page)
    await page.goto('/settings')
    await toggle(page).click()
    await expect(page.getByRole('alert')).toContainText('위치 사용이 꺼져 있어 켜지 못했어요.')
    await expect(toggle(page)).toHaveAttribute('aria-checked', 'false')

    await turnedOn(page)
    await page.goto('/map')
    await expect(page.getByText('지도를 준비하는 중…')).toBeVisible()
    await expect(mapTab(page, /한국/)).toHaveAttribute('aria-selected', 'true', { timeout: 8000 })
  })

  test('위치를 늦게 허용해도 보던 지도 탭은 그대로이고, 다시 열면 일본이다', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (ok) => {
        ;(window as unknown as { answer: () => void }).answer = () =>
          ok({ coords: { latitude: 35.68, longitude: 139.76 } } as GeolocationPosition)
      }
    })
    await turnedOn(page)
    await loginAsFake(page)
    await page.goto('/map')
    await expect(mapTab(page, /한국/)).toHaveAttribute('aria-selected', 'true', { timeout: 8000 })
    await page.evaluate('window.answer()')
    await page.waitForTimeout(300)
    await expect(mapTab(page, /한국/)).toHaveAttribute('aria-selected', 'true')
    // 앱 안에서 다른 화면에 갔다가 다시 엽니다
    await page.getByRole('link', { name: '지역 컬렉션' }).click()
    await expect(page).toHaveURL(/\/collections$/)
    await page.getByRole('link', { name: /지도/ }).first().click()
    await expect(mapTab(page, /일본/)).toHaveAttribute('aria-selected', 'true')
  })

  for (const theme of ['roastery', 'lab', 'kissaten'])
    test(`켠 화면: 가로 스크롤 없음, 접근성 위반 없음 (${theme})`, async ({ page, context }) => {
      await standAt(context, TOKYO)
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' })
      await page.goto('/settings')
      await toggle(page).click()
      await expect(page.getByText('지금 있는 나라는 일본')).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
    })
})

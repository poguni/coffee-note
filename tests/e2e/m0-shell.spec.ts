import AxeBuilder from '@axe-core/playwright'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

const THEMES = ['roastery', 'lab', 'kissaten'] as const
const isMobile = (width: number) => width < 768

test.describe('M0 로그인 화면', () => {
  for (const theme of THEMES) {
    test(`${theme}: 저장된 테마로 바로 그려지고 접근성 위반이 없다`, async ({ page }, info) => {
      await setStoredTheme(page, theme)
      await page.goto('/login')
      // 깜빡임 방지: 앱 코드보다 먼저 도는 index.html 스크립트가 테마를 정해 둠
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(page.getByRole('heading', { name: '로그인' })).toBeVisible()
      await expect(page.getByText('커피 노트', { exact: true })).toBeVisible()
      // 가입 화면은 없음 (구현 계획 3장 10)
      await expect(page.getByRole('link', { name: /가입/ })).toHaveCount(0)
      await page.screenshot({ path: info.outputPath(`login-${theme}.png`), fullPage: true })
      const axe = await new AxeBuilder({ page }).analyze()
      expect(axe.violations).toEqual([])
    })
  }

  test('로그인하지 않고 홈에 가면 로그인 화면으로 보낸다', async ({ page }) => {
    await page.goto('/settings')
    await expect(page).toHaveURL(/\/login$/)
  })
})

test.describe('M0 로그인 후 틀', () => {
  for (const theme of THEMES) {
    test(`${theme}: 홈과 메뉴가 너비에 맞게 보이고 접근성 위반이 없다`, async ({ page }, info) => {
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' })
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('heading', { name: '아직 기록한 커피가 없어요' })).toBeVisible()

      const width = page.viewportSize()!.width
      const tabBar = page.getByRole('navigation', { name: '하단 메뉴' })
      const sidebar = page.getByRole('navigation', { name: '주 메뉴' })
      if (isMobile(width)) {
        await expect(tabBar).toBeVisible()
        await expect(sidebar).toBeHidden()
        await expect(tabBar.getByRole('link')).toHaveCount(5)
        await expect(tabBar.getByRole('link', { name: '새 기록' })).toBeVisible()
        // 테마별 이름과 공통 이름이 함께 들림 (DESIGN.md 12.1)
        if (theme === 'kissaten')
          await expect(tabBar.getByRole('link', { name: '여권, 홈' })).toBeVisible()
        if (theme === 'lab')
          await expect(tabBar.getByRole('link', { name: '분석, 내 취향' })).toBeVisible()
        await expect(tabBar.getByRole('link', { name: /홈/ })).toHaveAttribute(
          'aria-current',
          'page',
        )
      } else {
        await expect(sidebar).toBeVisible()
        await expect(tabBar).toBeHidden()
        await expect(sidebar.getByRole('link', { name: /설정/ })).toBeVisible()
        await expect(sidebar.getByText('입문 모드')).toBeVisible()
      }
      // 가로 스크롤 없음
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)

      await page.screenshot({ path: info.outputPath(`home-${theme}.png`), fullPage: true })
      const axe = await new AxeBuilder({ page }).analyze()
      expect(axe.violations).toEqual([])
    })
  }

  test('설정에서 테마를 고르면 바로 바뀌고 계정에 저장한다', async ({ page }, info) => {
    const server = await loginAsFake(page)
    await page.goto('/settings')
    await page.getByRole('radio', { name: /브루 랩 노트/ }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'lab')
    await expect(page.getByRole('radio', { name: /브루 랩 노트/ })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    // 미리보기 기록 카드가 테마 카드 경계선 안에 있음 (세 테마 모두)
    for (const radio of await page
      .getByRole('radiogroup', { name: '디자인 테마' })
      .getByRole('radio')
      .all()) {
      const outer = (await radio.boundingBox())!
      const inner = (await radio.locator('[data-variant]').boundingBox())!
      expect(inner.x).toBeGreaterThanOrEqual(outer.x)
      expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5)
    }
    await expect.poll(() => server.writes).toContainEqual(expect.objectContaining({ theme: 'lab' }))
    await page.screenshot({ path: info.outputPath('settings-lab.png'), fullPage: true })

    // 입문 모드 끄기
    await page.getByRole('switch', { name: '입문 모드' }).click()
    await expect
      .poll(() => server.writes)
      .toContainEqual(expect.objectContaining({ beginner_mode: false }))
    await expect(page.getByRole('switch', { name: '입문 모드' })).toHaveAttribute(
      'aria-checked',
      'false',
    )

    const axe = await new AxeBuilder({ page }).analyze()
    expect(axe.violations).toEqual([])
  })

  test('계정 테마가 기기 테마와 다르면 계정 값을 따른다', async ({ page }) => {
    await setStoredTheme(page, 'roastery')
    await loginAsFake(page, { theme: 'kissaten', beginner_mode: true, default_country: 'KR' })
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'kissaten')
    expect(await page.evaluate(() => localStorage.getItem('cn-theme'))).toBe('kissaten')
  })

  test('첫 로그인이면 이 기기의 테마로 설정 행을 만든다', async ({ page }) => {
    await setStoredTheme(page, 'kissaten')
    const server = await loginAsFake(page, null)
    await page.goto('/')
    await expect.poll(() => server.settings?.theme).toBe('kissaten')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'kissaten')
  })

  test('설정을 불러오는 중에 고른 테마는 늦게 온 서버 값으로 되돌아가지 않는다', async ({
    page,
  }) => {
    await setStoredTheme(page, 'roastery')
    const server = await loginAsFake(
      page,
      { theme: 'roastery', beginner_mode: true, default_country: 'KR' },
      { settingsDelay: 1500 },
    )
    await page.goto('/settings')
    await page.getByRole('radio', { name: /킷사텐 패스포트/ }).click()
    // 늦은 응답(roastery)이 도착할 때까지 기다린 뒤에도 고른 테마가 남아 있어야 함
    await page.waitForTimeout(2000)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'kissaten')
    expect(server.settings?.theme).toBe('kissaten')
  })

  test('사진 화질은 기본으로 시작하고, 고르면 계정에 저장한다', async ({ page }) => {
    const server = await loginAsFake(page)
    await page.goto('/settings')
    const group = page.getByRole('group', { name: '사진 화질' })
    await expect(group.getByRole('radio', { name: /기본/ })).toBeChecked()
    await group.getByRole('radio', { name: /원본/ }).click()
    await expect(group.getByRole('radio', { name: /원본/ })).toBeChecked()
    await expect.poll(() => server.settings?.photo_quality).toBe('original')
    await group.getByRole('radio', { name: /중간/ }).click()
    await expect.poll(() => server.settings?.photo_quality).toBe('medium')
    // 다시 열어도 저장된 화질
    await page.reload()
    await expect(page.getByRole('radio', { name: /중간/ })).toBeChecked()
  })

  test('로그아웃은 이 기기에서만 하고 로그인 화면으로 간다', async ({ page }) => {
    const server = await loginAsFake(page)
    await page.goto('/settings')
    await page.getByRole('button', { name: '로그아웃' }).click()
    await expect(page).toHaveURL(/\/login$/)
    expect(server.logouts.some((u) => u.includes('scope=local'))).toBe(true)
    expect(
      await page.evaluate(() => Object.keys(localStorage).some((k) => k.endsWith('-auth-token'))),
    ).toBe(false)
  })
})

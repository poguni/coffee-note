import { expect, test } from '@playwright/test'
import { fakeSession, loginAsFake, PROJECT_REF } from '../e2e/fixtures'

// PWA (구현 계획 5-1): 홈 화면 설치 정보, 비행기 모드에서 용어 사전 열기

test('홈 화면에 설치할 수 있는 앱 정보와 아이콘이 있다', async ({ page, request }) => {
  await page.goto('/login')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await (await request.get(href!)).json()
  expect(manifest).toMatchObject({
    name: '커피 노트',
    short_name: '커피 노트',
    display: 'standalone',
    start_url: '/',
  })
  for (const icon of manifest.icons) {
    const res = await request.get(icon.src)
    expect(res.headers()['content-type']).toContain('image/png')
  }
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  expect((await request.get(apple!)).ok()).toBe(true)
})

test('인터넷이 끊겨도(비행기 모드) 용어 사전이 열린다', async ({ page, context }) => {
  await loginAsFake(page)
  await page.goto('/glossary')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  // 서비스 워커가 앱 파일(용어 사전 화면 포함)을 모두 저장할 때까지
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const keys = await caches.keys()
        const app = keys.find((k) => k.startsWith('cn-app-'))
        if (!app) return false
        const cached = await (await caches.open(app)).keys()
        return cached.some((r) => /GlossaryPage-.*\.js$/.test(r.url))
      }),
    )
    .toBe(true)

  // 기내: 인터넷이 없고, 가짜 응답도 걷어 내고, 로그인 토큰은 이미 만료된 상태로 새 탭에서 엽니다
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await context.unrouteAll({ behavior: 'ignoreErrors' })
  await context.setOffline(true)
  const plane = await context.newPage()
  await plane.addInitScript(
    ([key, session]) => localStorage.setItem(key, JSON.stringify(session)),
    [`sb-${PROJECT_REF}-auth-token`, fakeSession(true)] as const,
  )
  await plane.goto('/glossary')
  await expect(plane).toHaveURL(/\/glossary$/)
  await expect(plane.getByRole('heading', { level: 1 })).toBeVisible()
  await plane.getByRole('searchbox').first().fill('바디')
  await expect(plane.getByText('바디', { exact: false }).first()).toBeVisible()
  await context.setOffline(false)
})

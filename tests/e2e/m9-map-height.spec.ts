import { emptyDb, seedRecord } from './fakeDb'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

for (const theme of ['roastery', 'lab', 'kissaten'])
  test(`한일 지도: 데스크톱에서는 핀 설명까지 한 화면을 채운다 (${theme})`, async ({
    page,
  }, info) => {
    const db = emptyDb()
    seedRecord(db)
    await setStoredTheme(page, theme)
    await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' }, { db })
    const desktop = info.project.name === 'desktop'
    const map = page.locator('[data-fake-map]')
    const hint = page.getByText('핀을 누르면 매장 정보가 여기에 보여요.')
    for (const height of desktop ? [700, 900, 1220] : [844]) {
      if (desktop) await page.setViewportSize({ width: 1600, height })
      await page.goto('/map?tab=kr')
      await expect(hint).toBeVisible()
      if (!desktop) continue
      const box = (await hint.boundingBox())!
      const gap = height - (box.y + box.height)
      expect(gap, `${height}px 화면의 설명 아래 여백`).toBeGreaterThanOrEqual(16)
      expect(gap).toBeLessThanOrEqual(32)
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
      ).toBeLessThanOrEqual(0)
    }
    // 핀을 눌러도 지도 크기는 그대로고, 매장 카드가 화면 안으로 들어옴
    const before = (await map.boundingBox())!.height
    await page.getByRole('button', { name: /모노 로스터스.*방문 1회/ }).click()
    const card = page.getByRole('link', { name: /모노 로스터스/ }).last()
    await expect(card).toBeInViewport({ ratio: 1 })
    expect((await map.boundingBox())!.height).toBe(before)
  })

test('지도 아래에 생기는 내용도 바로 보이고, 내 주변을 닫아도 화면이 내려가지 않는다', async ({
  page,
}) => {
  const db = emptyDb()
  seedRecord(db)
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 37.5446, longitude: 127.0559 })
  await loginAsFake(page, undefined, { db })
  await page.goto('/map?tab=kr')
  const nearButton = page.getByRole('button', { name: '내 주변', exact: true })
  await nearButton.click()
  const near = page.getByRole('region', { name: '내 주변 1곳' })
  await expect(near.getByRole('button', { name: /모노 로스터스/ })).toBeInViewport({ ratio: 1 })
  // 내 주변이 열려 있어도 핀을 누르면 매장 카드가 보임
  const card = page.getByRole('link', { name: '모노 로스터스' })
  const pin = page.getByRole('button', { name: /모노 로스터스.*평균/ })
  await pin.click()
  await expect(card).toBeInViewport({ ratio: 1 })
  await near.getByRole('button', { name: '내 주변 닫기' }).click()
  await expect(nearButton).toBeFocused()
  await expect(nearButton).toBeInViewport()
  // 위로 돌아와 같은 핀을 다시 눌러도 카드로 내려감
  await page.evaluate(() => scrollTo(0, 0))
  await pin.click()
  await expect(card).toBeInViewport({ ratio: 1 })
})

test('매장을 불러오지 못하면 안내가 화면 안에 보인다', async ({ page }) => {
  const db = emptyDb()
  db.failOn = { table: 'cn_cafes', method: 'GET' }
  await loginAsFake(page, undefined, { db })
  await page.goto('/map?tab=kr')
  await expect(page.getByText('매장을 불러오지 못했어요.')).toBeInViewport({ ratio: 1 })
})

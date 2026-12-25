import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { SEOUL_CAFE_EXIF, type TestExif, withExif } from '../../src/test/exifJpeg'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

/** 모노 로스터스(FAKE_PLACES) 바로 앞 */
const SEONGSU: TestExif = { ...SEOUL_CAFE_EXIF, lat: [37, 32, 41], lng: [127, 3, 21] }
/** 喫茶ソワレ(FAKE_GOOGLE_PLACES) 바로 앞 */
const KYOTO: TestExif = { ...SEOUL_CAFE_EXIF, lat: [35, 0, 13], lng: [135, 46, 11] }

/** 빠른 기록을 열어 사진을 넣습니다. exif가 없으면 위치 없는 사진 */
async function addPhoto(page: Page, exif: TestExif | null) {
  await page.goto('/new')
  const dialog = page.getByRole('dialog', { name: '빠른 기록' })
  await expect(dialog).toBeVisible()
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 60
    c.height = 40
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]
  })
  const jpeg = new Uint8Array(Buffer.from(base64, 'base64'))
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'cafe.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(exif ? withExif(jpeg, exif) : jpeg),
  })
  await expect(dialog.getByRole('img', { name: '음료 사진 1' })).toBeVisible()
  return dialog
}

async function openPicker(page: Page) {
  await page.getByRole('button', { name: '매장 찾기', exact: true }).click()
  return page.getByRole('dialog', { name: '매장 찾기' })
}

const nearList = (page: Page) => page.getByRole('region', { name: '사진을 찍은 곳 근처' })

test.describe('M10 사진 위치로 매장 추천 (P-05)', () => {
  test('사진을 찍은 곳 근처 매장을 먼저 보여 주고, 누르면 고른다', async ({ page }) => {
    const server = await loginAsFake(page)
    const dialog = await addPhoto(page, SEONGSU)
    await expect(dialog.getByText('사진을 찍은 곳 근처 매장을 보여 드릴게요.')).toBeVisible()
    // 매장 찾기를 열기 전에는 위치를 보내지 않습니다
    expect(server.db.placeCalls).toHaveLength(0)

    await openPicker(page)
    await expect(nearList(page).getByRole('button')).toHaveCount(1)
    expect(server.db.placeCalls).toEqual([
      { action: 'nearby', country: 'KR', lat: 37.5447, lng: 127.0558 },
    ])
    await nearList(page)
      .getByRole('button', { name: /모노 로스터스.*m · 서울 성동구 연무장길 1/ })
      .click()
    await expect(dialog.getByText('서울 성동구 연무장길 1 · 카카오 장소 검색')).toBeVisible()
  })

  test('근처에 저장한 매장이 있으면 그 매장을 한 번만 보여 준다', async ({ page }) => {
    const db = emptyDb()
    seedRecord(db, {})
    Object.assign(db.cn_cafes[0], {
      name: '내 단골',
      provider: 'kakao',
      provider_place_id: '1001',
      lat: 37.5446,
      lng: 127.0559,
      updated_at: '2020-01-01T00:00:00Z',
    })
    // 최근 매장 20곳 밖의 오래된 단골도 찾습니다
    for (let i = 0; i < 20; i++)
      insertRow(db, 'cn_cafes', {
        name: `먼 매장 ${i}`,
        country: 'KR',
        provider: 'manual',
        lat: 35,
        lng: 129,
        updated_at: '2026-12-01T00:00:00Z',
      })
    await loginAsFake(page, undefined, { db })
    const dialog = await addPhoto(page, SEONGSU)
    await openPicker(page)
    await expect(nearList(page).getByRole('button')).toHaveCount(1)
    await nearList(page)
      .getByRole('button', { name: /내 단골.*저장한 매장/ })
      .click()
    await expect(dialog.getByText('내 단골')).toBeVisible()
  })

  test('일본에서 찍은 사진이면 일본 매장을 구글에서 찾아 이름을 확인한다', async ({ page }) => {
    const server = await loginAsFake(page)
    const dialog = await addPhoto(page, KYOTO)
    const picker = await openPicker(page)
    await expect(picker.getByRole('radio', { name: /일본/ })).toBeChecked()
    await expect(nearList(page).getByText('Google Maps')).toBeVisible()
    expect(server.db.placeCalls[0]).toMatchObject({ action: 'nearby', country: 'JP' })
    await nearList(page)
      .getByRole('button', { name: /喫茶ソワレ/ })
      .click()
    await page.getByRole('button', { name: '이 매장으로 정하기' }).click()
    await expect(dialog.getByText('喫茶ソワレ')).toBeVisible()
  })

  test('위치가 없는 사진이면 근처 매장 칸이 없다', async ({ page }) => {
    const server = await loginAsFake(page)
    await addPhoto(page, null)
    await openPicker(page)
    await expect(page.getByRole('searchbox', { name: '매장 이름이나 동네' })).toBeVisible()
    await expect(nearList(page)).toHaveCount(0)
    expect(server.db.placeCalls).toHaveLength(0)
  })

  test('근처에 카페가 없거나 찾지 못하면 이름으로 찾게 알린다', async ({ page }) => {
    await loginAsFake(page)
    await addPhoto(page, SEOUL_CAFE_EXIF)
    const picker = await openPicker(page)
    await expect(nearList(page).getByRole('status')).toHaveText(
      '300m 안에서 카페를 찾지 못했어요. 이름으로 찾아 주세요.',
    )
    await picker.getByRole('button', { name: '매장 찾기 닫기' }).click()

    await page.route('**/functions/v1/cn-place-search', (route) =>
      route.fulfill({ status: 502, json: { error: 'upstream_failed' } }),
    )
    await page.getByRole('button', { name: '사진 1 빼기' }).click()
    await addPhoto(page, SEONGSU)
    await openPicker(page)
    await expect(nearList(page).getByRole('alert')).toContainText('근처 매장을 찾지 못했어요.')
  })

  test('인터넷이 끊겼으면 카페가 없다고 하지 않고 찾지 못했다고 알린다', async ({
    page,
    context,
  }) => {
    await loginAsFake(page)
    await addPhoto(page, SEONGSU)
    await page.route('**/functions/v1/cn-place-search', (route) => route.abort())
    await context.setOffline(true)
    await openPicker(page)
    await expect(nearList(page).getByRole('alert')).toContainText('근처 매장을 찾지 못했어요.')
  })

  for (const theme of ['roastery', 'lab', 'kissaten'])
    test(`근처 매장 목록: 가로 스크롤 없음, 접근성 위반 없음 (${theme})`, async ({ page }) => {
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' })
      await addPhoto(page, KYOTO)
      await openPicker(page)
      await expect(nearList(page).getByRole('button')).toHaveCount(1)
      await expect
        .poll(() =>
          page.evaluate(
            () => document.getAnimations().filter((a) => a.playState === 'running').length,
          ),
        )
        .toBe(0)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
    })
})

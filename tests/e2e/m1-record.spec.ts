import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { SEOUL_CAFE_EXIF, withExif } from '../../src/test/exifJpeg'
import { emptyDb, seedRecord } from './fakeDb'
import {
  cardRole,
  expect,
  recentList,
  FAKE_USER,
  loginAsFake,
  setStoredTheme,
  test,
} from './fixtures'

const THEMES = ['roastery', 'lab', 'kissaten'] as const

/** 테스트용 사진: 브라우저 캔버스로 만든 600×400 PNG */
async function makePng(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 600
    c.height = 400
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#8a3e1e'
    ctx.fillRect(0, 0, 600, 400)
    ctx.fillStyle = '#f4eada'
    ctx.fillRect(100, 100, 200, 120)
    return c.toDataURL('image/png').split(',')[1]
  })
  return Buffer.from(base64, 'base64')
}

/** EXIF(카메라·촬영 설정·시각·GPS)를 넣은 시험용 JPEG */
async function makeJpegWithExif(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 480
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#3e5a45'
    ctx.fillRect(0, 0, 640, 480)
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]
  })
  return Buffer.from(withExif(new Uint8Array(Buffer.from(base64, 'base64')), SEOUL_CAFE_EXIF))
}

async function openQuickRecord(page: Page) {
  await page.goto('/new')
  await expect(page.getByRole('dialog', { name: '빠른 기록' })).toBeVisible()
}

test.describe('M1 빠른 기록', () => {
  test('매장 검색 → 음료 → 사진 → 점수 → 저장하면 홈에 카드가 생긴다', async ({ page }, info) => {
    const server = await loginAsFake(page)
    await openQuickRecord(page)
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })

    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    const picker = page.getByRole('dialog', { name: '매장 찾기' })
    await picker.getByRole('searchbox', { name: '매장 이름이나 동네' }).fill('모노')
    await picker.getByRole('button', { name: /모노 로스터스/ }).click()
    await expect(picker).toBeHidden()
    await expect(dialog.getByText('모노 로스터스')).toBeVisible()
    await expect(dialog.getByText('서울 성동구 연무장길 1 · 카카오 장소 검색')).toBeVisible()

    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('에티오피아 구지 함벨라')
    await dialog.getByRole('button', { name: '핸드드립' }).click()
    await dialog.getByRole('button', { name: 'HOT' }).click()
    await dialog.locator('input[type=file]').setInputFiles({
      name: 'coffee.jpg',
      mimeType: 'image/jpeg',
      buffer: await makeJpegWithExif(page),
    })
    await expect(dialog.getByRole('img', { name: '음료 사진 1' })).toBeVisible()

    // 5번째 원두를 두 번 누르면 4.5점
    await dialog.getByRole('button', { name: /^5점 주기/ }).click()
    await dialog.getByRole('button', { name: /^5점 주기/ }).click()
    await expect(dialog.getByText('4.5점, 최고예요')).toBeAttached()
    await dialog.getByRole('textbox', { name: '한 줄 감상' }).fill('식을수록 레몬 사탕 같은 단맛!')
    await dialog.getByRole('button', { name: /저장/ }).click()

    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page).toHaveURL(/\/$/)
    // 저장 완료 효과 (구현 계획 5-2)
    await expect(page.getByRole('status').filter({ hasText: '기록을 저장했어요' })).toBeVisible()
    const card = recentList(page).getByRole(cardRole(info), { name: /모노 로스터스/ })
    await expect(card).toBeVisible()
    await expect(card).toContainText('보완 필요')
    await expect(card).toContainText('에티오피아 구지 함벨라 · 핸드드립')
    await expect(card).toContainText('서울 성동구 연무장길 1 모노빌딩')

    // 저장된 값 (구현 계획 3장 2·3, PRD E-01·P-04)
    const db = server.db
    expect(db.cn_cafes).toHaveLength(1)
    expect(db.cn_cafes[0]).toMatchObject({
      provider: 'kakao',
      provider_place_id: '1001',
      city: '서울',
      district: '성수',
      city_en: 'SEOUL',
      road_address: '서울 성동구 연무장길 1',
      building_name: '모노빌딩',
    })
    expect(db.cn_drinks[0]).toMatchObject({
      overall: 9,
      drink_type: 'black',
      brew_method: 'pour_over',
      temperature: 'hot',
    })
    expect(db.cn_photos).toHaveLength(1)
    expect(db.cn_photos[0]).toMatchObject({
      kind: 'drink',
      is_cover: true,
      drink_id: db.cn_drinks[0].id,
      width: 640,
    })
    // EXIF는 줄인 파일에서 사라지므로 원본에서 읽어 행에 저장 (2026-12-21)
    const photo = db.cn_photos[0] as Record<string, unknown>
    expect(photo.exif).toMatchObject({ Make: 'Apple', Model: 'iPhone 15 Pro', ISO: 200 })
    expect(photo.lat as number).toBeCloseTo(37.5726, 3)
    expect(photo.lng as number).toBeCloseTo(126.9815, 3)
    expect(String(photo.taken_at)).toMatch(/^2026-12-20T/)
    expect(db.uploads.map((u) => u.path)).toEqual([
      expect.stringMatching(new RegExp(`^${FAKE_USER.id}/${db.cn_visits[0].id}/[\\w-]+\\.webp$`)),
      expect.stringMatching(/_thumb800\.webp$/),
    ])
    // 확장자는 실제로 만든 형식(WebP를 못 만들면 jpg)에 따라 정해지므로, .webp면 WebP로 줄여 올린 것
  })

  test('사진 화질이 원본이면 JPEG를 다시 저장하지 않고 그대로 올린다', async ({ page }) => {
    const server = await loginAsFake(page, {
      theme: 'roastery',
      beginner_mode: true,
      default_country: 'KR',
      photo_quality: 'original',
    })
    await openQuickRecord(page)
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    const picker = page.getByRole('dialog', { name: '매장 찾기' })
    await picker.getByRole('searchbox', { name: '매장 이름이나 동네' }).fill('모노')
    await picker.getByRole('button', { name: /모노 로스터스/ }).click()
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('케냐 AA')
    await dialog.locator('input[type=file]').setInputFiles({
      name: 'coffee.jpg',
      mimeType: 'image/jpeg',
      buffer: await makeJpegWithExif(page),
    })
    await expect(dialog.getByRole('img', { name: '음료 사진 1' })).toBeVisible()
    await dialog.getByRole('button', { name: /^4점 주기/ }).click()
    await dialog.getByRole('button', { name: /저장/ }).click()
    await expect(page.getByRole('dialog')).toBeHidden()

    const db = server.db
    expect(db.cn_photos[0]).toMatchObject({ width: 640, height: 480 })
    // 원본 파일 그대로(.jpg)이고, 썸네일도 같은 형식. 기본 화질이었다면 WebP로 다시 저장했을 것
    expect(db.uploads.map((u) => u.path)).toEqual([
      expect.stringMatching(/[\w-]+\.jpg$/),
      expect.stringMatching(/_thumb800\.jpg$/),
    ])
    expect((db.cn_photos[0] as Record<string, unknown>).exif).toMatchObject({ Make: 'Apple' })
  })

  test('필수 항목이 빠지면 저장하지 않고 알려 준다', async ({ page }) => {
    const server = await loginAsFake(page)
    await openQuickRecord(page)
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: /저장/ }).click()
    await expect(dialog.getByRole('alert').filter({ hasText: '매장을 골라 주세요.' })).toBeVisible()
    await expect(
      dialog.getByRole('alert').filter({ hasText: '무엇을 마셨는지 적어 주세요.' }),
    ).toBeVisible()
    await expect(dialog.getByRole('alert').filter({ hasText: '점수를 골라 주세요.' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: '매장 찾기' })).toBeFocused()
    expect(server.db.cn_visits).toHaveLength(0)
  })

  test('저장 도중 실패하면 만든 행을 되돌리고 쓴 내용은 남긴다', async ({ page }) => {
    const db = emptyDb()
    db.failOn = { table: 'cn_drinks', method: 'POST' }
    await loginAsFake(page, undefined, { db })
    await openQuickRecord(page)
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    await page.getByRole('searchbox', { name: '매장 이름이나 동네' }).fill('영도')
    await page.getByRole('button', { name: /영도 브루바/ }).click()
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('하우스 블렌드')
    await dialog.getByRole('button', { name: /^4점 주기/ }).click()
    await dialog.getByRole('button', { name: /저장/ }).click()
    await expect(dialog.getByRole('alert').filter({ hasText: '저장하지 못했어요' })).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: '무엇을 마셨나요?' })).toHaveValue(
      '하우스 블렌드',
    )
    expect(db.cn_visits).toHaveLength(0)
    expect(db.cn_cafes).toHaveLength(0)
  })

  test('검색되지 않는 매장은 지도 가운데 핀으로 직접 지정한다', async ({ page }) => {
    const server = await loginAsFake(page)
    await openQuickRecord(page)
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    await page.getByRole('button', { name: '지도에서 직접 위치 지정' }).click()
    const pin = page.getByRole('dialog', { name: '지도에서 위치 지정' })
    await expect(pin.getByText('서울 중구 세종대로 110 서울특별시청')).toBeVisible()
    await pin.getByRole('button', { name: '이 위치로 정하기' }).click()
    await expect(pin.getByRole('alert')).toHaveText('매장 이름을 적어 주세요.')
    await pin.getByRole('textbox', { name: '매장 이름' }).fill('골목 끝 로스터리')
    await pin.getByRole('button', { name: '이 위치로 정하기' }).click()
    await expect(dialog.getByText('골목 끝 로스터리')).toBeVisible()
    await expect(dialog.getByText('서울 중구 세종대로 110 서울특별시청 · 직접 지정')).toBeVisible()
    expect(server.db.placeCalls.some((c) => c.action === 'reverse')).toBe(true)
  })
})

test.describe('M1 한 잔 상세', () => {
  test('고치기와 지우기', async ({ page }) => {
    const db = emptyDb()
    const { drinkId } = seedRecord(db, {
      photos: [
        {
          kind: 'drink',
          storage_path: `${FAKE_USER.id}/v/a.webp`,
          thumb_path: `${FAKE_USER.id}/v/a_thumb800.webp`,
          is_cover: true,
        },
      ],
    })
    await loginAsFake(page, undefined, { db })
    await page.goto(`/drinks/${drinkId}`)
    await expect(page.getByRole('heading', { level: 1, name: /에티오피아 구지/ })).toBeVisible()
    await expect(page.getByText('빠른 기록만 있어요')).toBeVisible()
    await expect(page.getByRole('img', { name: '종합 점수 4.5점, 최고예요' })).toBeVisible()
    await expect(page.getByRole('link', { name: '카카오맵에서 열기' })).toHaveAttribute(
      'href',
      'https://place.map.kakao.com/1001',
    )

    await page.getByRole('link', { name: '고치기' }).click()
    const edit = page.getByRole('dialog', { name: '기록 고치기' })
    await expect(edit.getByRole('textbox', { name: '무엇을 마셨나요?' })).toHaveValue(
      '에티오피아 구지',
    )
    await expect(edit.getByRole('button', { name: '핸드드립' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await edit.getByRole('button', { name: /^3점 주기/ }).click()
    await edit.getByRole('button', { name: '고친 내용 저장' }).click()
    await expect(edit).toBeHidden()
    await expect(page.getByRole('img', { name: '종합 점수 3.0점, 괜찮아요' })).toBeVisible()
    expect(db.cn_drinks[0].overall).toBe(6)

    await page.getByRole('button', { name: '지우기' }).click()
    await page
      .getByRole('dialog', { name: '이 기록을 지울까요?' })
      .getByRole('button', { name: '지우기' })
      .click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { name: '아직 기록한 커피가 없어요' })).toBeVisible()
    expect(db.cn_visits).toHaveLength(0)
    expect(db.cn_cafes).toHaveLength(1) // 매장은 남김
    expect(db.removed).toEqual([`${FAKE_USER.id}/v/a.webp`, `${FAKE_USER.id}/v/a_thumb800.webp`])
  })
})

test.describe('M1 세 테마 화면', () => {
  for (const theme of THEMES) {
    test(`${theme}: 기록 카드·빠른 기록·상세가 테마 모양으로 보이고 접근성 위반이 없다`, async ({
      page,
    }, info) => {
      const db = emptyDb()
      const kr = seedRecord(db)
      seedRecord(db, {
        cafe: {
          name: '喫茶 ほたる',
          name_alias: '킷사 호타루',
          country: 'JP',
          city: '교토',
          district: '祇園',
          city_en: 'KYOTO',
          provider: 'manual',
          provider_place_id: null,
        },
        visit: { visited_at: '2026-11-30', is_detailed: true },
        drink: {
          name: '深煎り 블렌드',
          brew_method: 'flannel',
          overall: 8,
          flavor_tags: ['초콜릿·견과 · 다크초콜릿'],
        },
      })
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' }, { db })
      await page.goto('/')
      const cards = recentList(page).getByRole(cardRole(info), {
        name: /모노 로스터스|喫茶 ほたる/,
      })
      await expect(cards).toHaveCount(2)
      if (theme === 'lab')
        await expect(page.getByText('KR-0001 · 2026.12.14', { exact: true })).toBeVisible()
      await expect(page.getByText('서울 성동구 연무장길 1 모노빌딩').first()).toBeVisible()
      if (theme === 'kissaten') {
        await expect(page.getByText('KYOTO · 祇園 → ネルドリップ')).toBeVisible()
        // 도장은 연도·월일 두 줄, 낭독기에는 방문일까지 읽힘
        await expect(
          page.getByRole('img', { name: /종합 점수 .*, 방문일 2026\.12\.14$/ }).first(),
        ).toBeVisible()
      }
      if (theme === 'roastery')
        await expect(page.getByText('2026.12.14', { exact: true })).toBeVisible()
      await page.screenshot({ path: info.outputPath(`home-${theme}.png`), fullPage: true })
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

      await page.goto('/new')
      await page.getByRole('button', { name: /^4점 주기/ }).click()
      await page.screenshot({ path: info.outputPath(`quick-${theme}.png`) })
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

      await page.goto(`/drinks/${kr.drinkId}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.screenshot({ path: info.outputPath(`detail-${theme}.png`), fullPage: true })
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    })
  }
})

test.describe('M1 고치기 부분 실패 (코드 리뷰 반영)', () => {
  test('새 사진 2장 중 2번째가 실패하면 그 사진 파일만 지우고, 다시 저장해도 중복되지 않는다', async ({
    page,
  }) => {
    const db = emptyDb()
    const { drinkId } = seedRecord(db)
    db.failOn = { table: 'cn_photos', method: 'POST', nth: 2 }
    await loginAsFake(page, undefined, { db })
    await page.goto(`/drinks/${drinkId}/edit`)
    const edit = page.getByRole('dialog', { name: '기록 고치기' })
    const png = await makePng(page)
    for (const name of ['a.png', 'b.png']) {
      await edit
        .locator('input[type=file]')
        .setInputFiles({ name, mimeType: 'image/png', buffer: png })
      await expect(
        edit.getByRole('img', { name: new RegExp(`사진 ${name === 'a.png' ? 1 : 2}`) }),
      ).toBeVisible()
    }
    await edit.getByRole('button', { name: '고친 내용 저장' }).click()
    await expect(edit.getByRole('alert').filter({ hasText: '저장하지 못했어요' })).toBeVisible()
    // 첫 사진은 저장되고, 실패한 두 번째 사진의 파일 2개만 지워짐
    expect(db.cn_photos).toHaveLength(1)
    expect(db.uploads).toHaveLength(4)
    expect(db.removed).toHaveLength(2)
    expect(db.removed).toEqual(db.uploads.slice(2).map((u) => u.path))

    await edit.getByRole('button', { name: '고친 내용 저장' }).click()
    await expect(edit).toBeHidden()
    expect(db.cn_photos).toHaveLength(2)
    expect(db.cn_photos.filter((p) => p.is_cover)).toHaveLength(1)
    expect(new Set(db.cn_photos.map((p) => p.storage_path)).size).toBe(2)
  })

  test('저장하는 동안에는 닫을 수 없다', async ({ page }) => {
    const db = emptyDb()
    const { drinkId } = seedRecord(db)
    await loginAsFake(page, undefined, { db })
    // 음료 저장 응답을 늦춰 저장 중인 상태를 만듭니다
    await page.route('**/rest/v1/cn_drinks**', async (route) => {
      if (route.request().method() === 'PATCH') await new Promise((r) => setTimeout(r, 1500))
      await route.fallback()
    })
    await page.goto(`/drinks/${drinkId}/edit`)
    const edit = page.getByRole('dialog', { name: '기록 고치기' })
    await edit.getByRole('button', { name: '고친 내용 저장' }).click()
    await expect(edit.getByRole('button', { name: '닫기' })).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(edit).toBeVisible()
    await expect(edit).toBeHidden({ timeout: 5000 })
  })
})

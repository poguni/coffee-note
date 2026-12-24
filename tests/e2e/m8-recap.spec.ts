import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

/** 2026년 한국 2번·교토 1번, 2025년 1번. 올해의 커피는 교토의 5점 */
function twoYears() {
  const db = emptyDb()
  const bean = insertRow(db, 'cn_beans', {
    name: '함벨라',
    roaster: '모노 로스터스',
    origin_country: '에티오피아',
    origin_region: '구지',
    process: 'washed',
    roast_level: 'light',
  })
  const mono = seedRecord(db, {
    visit: { visited_at: '2026-03-02', is_detailed: true },
    drink: {
      name: '에티오피아 구지',
      bean_id: bean.id,
      price: 6000,
      currency: 'KRW',
      flavor_tags: ['꽃 · 자스민', '시트러스 · 레몬'],
    },
    photos: [
      {
        kind: 'drink',
        storage_path: 'u/v/a.webp',
        thumb_path: 'u/v/a_thumb800.webp',
        is_cover: true,
      },
    ],
  })
  const add = (visited_at: string, name: string, overall: number) => {
    const visit = insertRow(db, 'cn_visits', { cafe_id: mono.cafeId, visited_at })
    insertRow(db, 'cn_drinks', { visit_id: visit.id, name, overall })
  }
  add('2026-06-01', '콜롬비아 필터', 7)
  add('2025-12-31', '작년의 한 잔', 10)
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
      coords_fetched_at: new Date().toISOString(),
    },
    visit: { visited_at: '2026-12-10' },
    drink: { name: '젤리 소다', drink_type: 'signature', brew_method: null, overall: 10 },
  })
  return { db, mono }
}

/** 2×2 갈색 PNG (카드에 넣을 수 있는 온전한 사진) */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEUlEQVR4nGOospKrspJjgFAAGHYDSQByEHIAAAAASUVORK5CYII=',
  'base64',
)

const axe = (page: Page) =>
  new AxeBuilder({ page }).analyze().then((r) => r.violations.map((v) => v.id))

/** JPEG의 크기 (SOF 마커의 높이·너비) */
function jpegSize(b: Buffer): [number, number] {
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2))
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
  throw new Error('JPEG가 아님')
}

async function saveCard(page: Page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '이미지 저장' }).click(),
  ])
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
}

test.describe('M8 연말 결산과 공유 카드', () => {
  for (const theme of ['roastery', 'lab', 'kissaten']) {
    test(`결산: 한 해의 커피·카페·도시를 보고 해를 바꾸며, 카드로 저장한다 (${theme})`, async ({
      page,
    }) => {
      await page.clock.setFixedTime(new Date('2026-12-24T12:00:00+09:00'))
      const { db } = twoYears()
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' }, { db })
      await page.goto('/taste')
      await page.getByRole('link', { name: '2026년 커피 결산 보기' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('2026년 커피 결산')
      await expect(page.getByText('아직 한 해가 끝나지 않아')).toBeVisible()
      const drinks = page.getByRole('region', { name: '올해의 커피' }).getByRole('link')
      await expect(drinks).toHaveCount(3)
      await expect(drinks.first()).toContainText('젤리 소다')
      const cafe = page.getByRole('region', { name: '올해의 카페' })
      await expect(cafe).toContainText('모노 로스터스')
      await expect(cafe).toContainText('2번 방문')
      const cities = page.getByRole('region', { name: '다녀온 도시' }).getByRole('listitem')
      await expect(cities).toHaveText([/서울.*2번 · 매장 1곳/, /교토.*1번 · 매장 1곳/])

      await page.getByRole('button', { name: '공유 카드 만들기' }).click()
      const dialog = page.getByRole('dialog', { name: '공유 카드' })
      await expect(
        dialog.getByRole('img', { name: /2026년의 커피.*기록한 잔 3잔.*올해의 커피 젤리 소다/ }),
      ).toBeVisible()
      await expect(dialog.getByRole('checkbox')).toHaveCount(0)
      expect(await axe(page)).toEqual([])
      const card = await saveCard(page)
      expect(card.name).toBe('coffee-note-2026.jpg')
      expect(jpegSize(card.bytes)).toEqual([1080, 1350])
      await dialog.getByRole('button', { name: '닫기' }).click()

      await page.getByRole('combobox', { name: '연도' }).selectOption('2025')
      await expect(page).toHaveURL(/year=2025/)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('2025년 커피 결산')
      await expect(drinks).toHaveCount(1)
      await expect(page.getByText('아직 한 해가 끝나지 않아')).toHaveCount(0)
      await page.getByRole('link', { name: '2025년 기록 모두 보기' }).click()
      await expect(page.getByText('작년의 한 잔').first()).toBeVisible()
      await expect(page.getByText('젤리 소다')).toHaveCount(0)
    })
  }

  test('한 잔 카드: 사진을 넣고 빼며 저장하고, 기기의 공유 창으로 보낸다', async ({ page }) => {
    const { db, mono } = twoYears()
    await page.addInitScript(() => {
      navigator.canShare = () => true
      navigator.share = (data) => {
        ;(window as unknown as { shared: string }).shared = data!.files![0].name
        return Promise.resolve()
      }
    })
    await loginAsFake(page, undefined, { db })
    await page.route('**/storage/v1/object/cn-photos/**', (route) =>
      route.fulfill({ contentType: 'image/png', body: PHOTO }),
    )
    await page.goto(`/drinks/${mono.drinkId}`)
    await page.getByRole('button', { name: '공유 카드' }).click()
    const dialog = page.getByRole('dialog', { name: '공유 카드' })
    await expect(
      dialog.getByRole('img', { name: /에티오피아 구지 · 핸드드립.*4\.5점.*워시드.*향미 자스민/ }),
    ).toBeVisible()
    await expect(dialog.getByRole('alert')).toHaveCount(0)
    const withPhoto = await saveCard(page)
    expect(withPhoto.name).toBe('coffee-note-2026-03-02.jpg')
    expect(jpegSize(withPhoto.bytes)).toEqual([1080, 1350])

    await dialog.getByRole('checkbox', { name: '사진 넣기' }).uncheck()
    await expect(dialog.getByRole('button', { name: '이미지 저장' })).toBeEnabled()
    const plain = await saveCard(page)
    expect(plain.bytes.equals(withPhoto.bytes)).toBe(false)

    await dialog.getByRole('button', { name: '공유하기' }).click()
    await expect.poll(() => page.evaluate('window.shared')).toBe('coffee-note-2026-03-02.jpg')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('button', { name: '공유 카드' })).toBeFocused()
  })

  test('한 잔 카드: 사진을 받지 못하면 알려 주고 사진 없이 만든다', async ({ page }) => {
    const { db, mono } = twoYears()
    await loginAsFake(page, undefined, { db })
    // 서버 오류일 때와 파일이 깨졌을 때
    for (const reply of [
      { status: 500, json: { message: 'fake failure' } },
      { contentType: 'image/webp', body: 'broken' },
    ]) {
      await page.route('**/storage/v1/object/cn-photos/**', (route) => route.fulfill(reply))
      await page.goto(`/drinks/${mono.drinkId}`)
      await page.getByRole('button', { name: '공유 카드' }).click()
      await expect(page.getByRole('alert')).toContainText('사진 없이 만들었어요')
      await expect(page.getByRole('button', { name: '이미지 저장' })).toBeEnabled()
    }
  })

  test('한 잔 카드: 그리는 중에 닫고 같은 날의 다른 잔을 열면 그 잔의 카드를 만든다', async ({
    page,
  }) => {
    const { db, mono } = twoYears()
    const other = insertRow(db, 'cn_drinks', {
      visit_id: mono.visitId,
      name: '둘째 잔',
      overall: 4,
    })
    await loginAsFake(page, undefined, { db })
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    let asked = 0
    await page.route('**/storage/v1/object/cn-photos/**', async (route) => {
      asked += 1
      if (asked === 1) await held
      await route.fulfill({ contentType: 'image/png', body: PHOTO })
    })
    await page.goto(`/drinks/${mono.drinkId}`)
    await page.getByRole('button', { name: '공유 카드' }).click()
    await expect.poll(() => asked).toBe(1)
    await page.keyboard.press('Escape')
    // 새로 고치지 않고 다른 잔으로 (앞의 그리기가 아직 진행 중)
    await page.evaluate((path) => {
      history.pushState(null, '', path)
      dispatchEvent(new PopStateEvent('popstate'))
    }, `/drinks/${other.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('둘째 잔')
    await page.getByRole('button', { name: '공유 카드' }).click()
    // 앞의 사진이 아직 오지 않았어도 이 잔의 사진을 따로 받아 그립니다
    await expect(page.getByRole('img', { name: /공유 카드\. 둘째 잔/ })).toBeVisible()
    expect(asked).toBe(2)
    release()
  })

  test('결산 카드: 인터넷이 끊겨도 기기 안에서 만든다', async ({ page, context }) => {
    const { db } = twoYears()
    await loginAsFake(page, undefined, { db })
    await page.goto('/taste/recap')
    await expect(page.getByRole('region', { name: '올해의 커피' })).toBeVisible()
    await context.setOffline(true)
    await page.getByRole('button', { name: '공유 카드 만들기' }).click()
    await expect(page.getByRole('button', { name: '이미지 저장' })).toBeEnabled({ timeout: 10_000 })
  })

  test('결산: 기록이 없으면 첫 기록을 권한다', async ({ page }) => {
    await loginAsFake(page)
    await page.goto('/taste/recap')
    await expect(page.getByText('아직 기록이 없어요')).toBeVisible()
    await expect(page.getByRole('button', { name: '공유 카드 만들기' })).toHaveCount(0)
  })
})

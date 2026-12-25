import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { emptyDb, FAKE_USER_ID, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

const KYOTO = {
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
}
const INTENSITY = { aroma: 5, acidity: 4, sweetness: 4, bitterness: 2, body: 2, finish: 4 }

/** 30잔: 에티오피아 워시드 12잔은 높은 점수, 브라질 내추럴 18잔은 낮은 점수. 방문은 한국 2곳과 교토 */
function thirtyDrinks() {
  const db = emptyDb()
  const mono = seedRecord(db, {
    visit: { visited_at: '2026-12-01', is_detailed: true },
    drink: { name: '첫 잔', overall: 9, price: 6000, currency: 'KRW', intensity: INTENSITY },
  })
  const guji = insertRow(db, 'cn_beans', {
    name: '구지',
    origin_country: '에티오피아',
    process: 'washed',
    roast_level: 'light',
  })
  const santos = insertRow(db, 'cn_beans', {
    name: '산토스',
    origin_country: '브라질',
    process: 'natural',
    roast_level: 'dark',
  })
  Object.assign(db.cn_drinks[0], { bean_id: guji.id, flavor_tags: ['꽃 · 자스민'] })
  const kyoto = seedRecord(db, {
    cafe: KYOTO,
    visit: { visited_at: '2026-12-10', is_detailed: true },
    drink: {
      name: '교토 한 잔',
      overall: 9,
      price: 700,
      currency: 'JPY',
      bean_id: guji.id,
      flavor_tags: ['꽃 · 자스민', '시트러스 · 레몬'],
      intensity: { ...INTENSITY, body: 5 },
    },
  })
  for (let i = 0; i < 28; i++) {
    const good = i < 10
    // 5잔마다 방문 하나 (모노 로스터스)
    if (i % 5 === 0)
      insertRow(db, 'cn_visits', {
        cafe_id: mono.cafeId,
        visited_at: `2026-11-${String(10 + i / 5).padStart(2, '0')}`,
        is_detailed: true,
      })
    insertRow(db, 'cn_drinks', {
      visit_id: db.cn_visits.at(-1)!.id,
      name: good ? '구지 필터' : '산토스 필터',
      overall: good ? 9 : 5,
      bean_id: good ? guji.id : santos.id,
      flavor_tags: good ? ['꽃 · 자스민', '시트러스 · 레몬'] : ['초콜릿·견과 · 땅콩'],
      intensity: good ? INTENSITY : { ...INTENSITY, acidity: 1, body: 5 },
    })
  }
  return { db, mono, kyoto }
}

const axe = (page: Page) =>
  new AxeBuilder({ page }).analyze().then((r) => r.violations.map((v) => v.id))

test.describe('M7 돌아보기와 지도 확장', () => {
  for (const theme of ['roastery', 'lab', 'kissaten']) {
    test(`30잔의 취향 프로필·향미 구름·통계와 맛 레이더 (${theme})`, async ({ page }) => {
      await page.clock.setFixedTime(new Date('2026-12-24T12:00:00+09:00'))
      const { db, kyoto } = thirtyDrinks()
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' }, { db })
      await page.goto('/taste')
      const profile = page.getByRole('region', { name: '내가 좋아하는 커피' })
      await expect(
        profile.getByText('에티오피아, 워시드, 라이트 로스팅 커피와 꽃, 시트러스 향미를 좋아해요.'),
      ).toBeVisible()
      await expect(profile.getByText('12잔 중 12잔 · 평균 4.5').first()).toBeVisible()

      const months = page.getByRole('list', { name: '최근 12개월 방문' })
      await expect(months.getByRole('listitem')).toHaveCount(12)
      await expect(months.getByRole('listitem').first()).toHaveText(
        /2026년 12월.*한국 1번 · 일본 1번/,
      )
      await expect(months.getByRole('listitem').nth(1)).toHaveText(/2026년 11월.*한국 6번/)
      const spent = page.getByRole('region', { name: '음료 지출' })
      await expect(spent.getByText('6,000원', { exact: true })).toBeVisible()
      await expect(spent.getByText('700엔', { exact: true })).toBeVisible()
      const cafes = page.getByRole('region', { name: '많이 간 매장' })
      await expect(cafes.getByRole('listitem').first()).toHaveText(/모노 로스터스.*한국 · 7번/)
      expect(await axe(page)).toEqual([])
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(0)

      // 향미 구름에서 그 향미의 기록으로
      await page
        .getByRole('region', { name: '향미 구름' })
        .getByRole('link', { name: '땅콩 18잔' })
        .click()
      await expect(page).toHaveURL(/\/records\?flavor=/)
      await expect(page.getByText('산토스 필터').first()).toBeVisible()
      await expect(page.getByText('구지 필터')).toHaveCount(0)
      await expect(page.getByRole('combobox', { name: '향미' })).toHaveValue('초콜릿·견과 · 땅콩')

      // 맛 레이더: 처음에는 내 평균, 고르면 다른 한 잔과 겹침
      await page.goto(`/drinks/${kyoto.drinkId}`)
      const radar = page.getByRole('region', { name: '맛 레이더' })
      await expect(
        radar.getByRole('img', { name: /이 잔: 향 5, .*바디 5.*내 평균: 향 5/ }),
      ).toBeVisible()
      await radar
        .getByRole('combobox', { name: '겹쳐 비교하기' })
        .selectOption({ label: '2026.12.01 모노 로스터스 · 첫 잔' })
      await expect(radar.getByRole('img', { name: /첫 잔: 향 5, .*바디 2/ })).toBeVisible()
      expect(await axe(page)).toEqual([])
    })
  }

  test('여정선: 방문 순서대로 잇고 끌 수 있으며, 브루 랩은 꺼진 채 시작한다. 핀은 방문 수와 점수에 따라 달라진다', async ({
    page,
  }) => {
    const { db } = thirtyDrinks()
    const server = await loginAsFake(page, undefined, { db })
    await page.goto('/map?tab=all')
    const map = page.locator('[data-fake-gmap]')
    // 모노(11월 여러 번, 12월 1일) → 교토(12월 10일): 두 점
    await expect(map).toHaveAttribute('data-journey', '2')
    await expect(map).toHaveAttribute('data-journey-color', '#b5532a')
    const toggle = page.getByRole('button', { name: '여정선' })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(map).not.toHaveAttribute('data-journey')

    const mono = map.getByRole('button', { name: /^모노 로스터스/ }).locator('..')
    await expect(mono).toHaveAttribute('data-size', '3')
    await expect(mono).toHaveAttribute('data-tone', 'mid')
    const kyoto = map.getByRole('button', { name: /^소와레/ }).locator('..')
    await expect(kyoto).toHaveAttribute('data-size', '1')
    await expect(kyoto).toHaveAttribute('data-tone', 'high')

    // 한국 탭에는 한 곳뿐이라 여정선이 없음
    await toggle.click()
    await page.getByRole('tab', { name: /한국/ }).click()
    await expect(page.locator('[data-fake-map]')).toBeVisible()
    await expect(page.locator('[data-fake-map]')).not.toHaveAttribute('data-journey')

    server.settings!.theme = 'lab'
    await page.addInitScript(() => localStorage.setItem('cn-theme', 'lab'))
    await page.goto('/map?tab=all')
    await expect(page.getByRole('button', { name: '여정선' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await page.getByRole('button', { name: '여정선' }).click()
    await expect(map).toHaveAttribute('data-journey-color', '#2f5bd3')
  })

  test('한국 탭의 여정선은 카카오맵에 그린다', async ({ page }) => {
    const { db } = thirtyDrinks()
    seedRecord(db, {
      cafe: { name: '영도 브루바', provider_place_id: '1002', lat: 35.09, lng: 129.04 },
    })
    await loginAsFake(page, undefined, { db })
    await page.goto('/map?tab=kr')
    await expect(page.locator('[data-fake-map]')).toHaveAttribute('data-journey', '2')
  })

  test('내 주변: 가까운 기록과 가 보고 싶은 곳을 거리순으로 보여 주고, 다른 탭에 있으면 전체 탭에서 고른다', async ({
    page,
    context,
  }) => {
    const { db } = thirtyDrinks()
    insertRow(db, 'cn_cafes', {
      ...KYOTO,
      name: '교토 위시',
      name_alias: null,
      provider_place_id: 'wish',
      lat: 35.02,
      is_wishlist: true,
    })
    await context.grantPermissions(['geolocation'])
    await context.setGeolocation({ latitude: 35.004, longitude: 135.77 })
    const server = await loginAsFake(page, undefined, { db })
    await page.goto('/map?tab=kr')
    await page.getByRole('button', { name: '내 주변', exact: true }).click()
    const near = page.getByRole('region', { name: '내 주변 2곳' })
    await expect(near.getByRole('listitem')).toHaveText([
      /喫茶ソワレ방문 1회 · 40m/,
      /교토 위시가 보고 싶은 곳 · 1\.8km/,
    ])
    await expect(page.getByRole('tab', { name: /전체/ })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByTitle('현재 위치')).toBeVisible()
    await expect.poll(() => page.evaluate('window.__fakeGmap.zoom')).toBe(14)
    await expect(near.getByRole('heading')).toBeFocused()
    // 가 보고 싶은 곳을 끄고 켜도 지도가 전체 범위로 돌아가지 않음
    const wish = page.getByRole('button', { name: '가 보고 싶은 곳', exact: true })
    await wish.click()
    await expect(page.locator('[data-wish]')).toHaveCount(0)
    expect(await page.evaluate('window.__fakeGmap.zoom')).toBe(14)
    // 앱이 옮긴 탭은 마지막 탭으로 저장하지 않음
    expect(server.settings?.last_map_tab).toBeUndefined()
    await near.getByRole('button', { name: /교토 위시/ }).click()
    await expect(page.getByRole('article', { name: '교토 위시' })).toBeVisible()
    expect(await axe(page)).toEqual([])
    await near.getByRole('button', { name: '내 주변 닫기' }).click()
    await expect(page.getByTitle('현재 위치')).toHaveCount(0)
    await expect(page.getByRole('button', { name: '내 주변', exact: true })).toBeFocused()
    // 탭을 직접 바꾸면 그 탭의 매장이 모두 보이게 맞춤
    await page.getByRole('tab', { name: /일본/ }).click()
    await expect.poll(() => page.evaluate('window.__fakeGmap.zoom')).toBe(10)
  })

  test('내 주변: 5km 안에 없으면 가장 가까운 곳을, 위치를 막았으면 이유를 알려 준다', async ({
    page,
    context,
  }) => {
    const { db } = thirtyDrinks()
    await context.grantPermissions(['geolocation'])
    await context.setGeolocation({ latitude: 35.1796, longitude: 129.0756 })
    await loginAsFake(page, undefined, { db })
    await page.goto('/map?tab=kr')
    await page.getByRole('button', { name: '내 주변', exact: true }).click()
    const near = page.getByRole('region', { name: '내 주변 0곳' })
    await expect(near.getByText('5km 안에는 없어요. 가장 가까운 곳이에요.')).toBeVisible()
    await expect(near.getByRole('listitem')).toHaveCount(1)

    await context.clearPermissions()
    await page.reload()
    await page.getByRole('button', { name: '내 주변', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('위치')
  })

  test('내 주변: 위치를 기다리는 사이 다른 화면으로 가면 늦게 온 답을 버린다', async ({ page }) => {
    const { db } = thirtyDrinks()
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (ok) => {
        ;(window as unknown as { answer: () => void }).answer = () =>
          ok({ coords: { latitude: 33.59, longitude: 130.4 } } as GeolocationPosition)
      }
    })
    await loginAsFake(page, undefined, { db })
    await page.goto('/map?tab=kr')
    const button = page.getByRole('button', { name: '내 주변', exact: true })
    await button.click()
    await page.getByRole('tab', { name: /일본/ }).click()
    await expect(button).toBeEnabled()
    await page.evaluate('window.answer()')
    await expect(page).toHaveURL(/tab=jp$/)
    await expect(page.getByRole('region', { name: /내 주변/ })).toHaveCount(0)

    // 일본의 새 도시(후쿠오카)에서 한국 탭: 카카오맵 대신 전체 탭으로
    await page.getByRole('tab', { name: /한국/ }).click()
    await button.click()
    await page.evaluate('window.answer()')
    await expect(page.getByRole('tab', { name: /전체/ })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('region', { name: '내 주변 0곳' })).toBeVisible()

    // 화면을 떠난 뒤에 온 답은 그 화면의 주소를 바꾸지 않음
    await page.getByRole('tab', { name: /한국/ }).click()
    await button.click()
    await page
      .getByRole('link', { name: /용어 사전/ })
      .first()
      .click()
    await expect(page).toHaveURL(/\/glossary$/)
    await page.evaluate('window.answer()')
    await page.waitForTimeout(300)
    await expect(page).toHaveURL(/\/glossary$/)
  })

  test('내보내기: 내 cn_ 데이터만 CSV·JSON으로 받고, 실패하면 알려 준다', async ({ page }) => {
    const { db } = thirtyDrinks()
    // 서버 정책이 뚫렸다고 가정해도 다른 사용자의 행은 파일에 넣지 않음
    insertRow(db, 'cn_beans', { name: '남의 원두', user_id: 'someone-else' })
    insertRow(db, 'cn_bean_purchases', { cafe_id: db.cn_cafes[0].id, name: '산 원두' })
    const { id } = insertRow(db, 'cn_collections', { name: '성수동' })
    insertRow(db, 'cn_collection_cafes', { collection_id: id, cafe_id: db.cn_cafes[0].id })
    insertRow(db, 'cn_photos', {
      visit_id: db.cn_visits[0].id,
      kind: 'cafe',
      storage_path: `${FAKE_USER_ID}/v/a.webp`,
      thumb_path: `${FAKE_USER_ID}/v/a_thumb800.webp`,
    })
    await loginAsFake(page, undefined, { db })
    const asked: string[] = []
    page.on('request', (r) => {
      const m = /\/rest\/v1\/([a-z_]+)/.exec(r.url())
      if (m) asked.push(m[1])
    })
    await page.goto('/settings')
    const section = page.getByRole('region', { name: '데이터 내보내기' })
    const save = async (name: string) => {
      const [file] = await Promise.all([
        page.waitForEvent('download'),
        section.getByRole('button', { name }).click(),
      ])
      return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') }
    }
    const csv = await save('CSV로 받기')
    expect(csv.name).toMatch(/^coffee-note-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(csv.text.trimEnd().split('\r\n')).toHaveLength(31)
    expect(csv.text).toContain('교토 한 잔')
    await expect(section.getByText(/30잔의 기록을/)).toBeVisible()

    const json = await save('JSON으로 받기')
    const data = JSON.parse(json.text) as Record<string, Record<string, unknown>[]>
    expect(data.cn_drinks).toHaveLength(30)
    expect(data.cn_beans.map((b) => b.name)).toEqual(['구지', '산토스'])
    expect(data.cn_bean_purchases.map((b) => b.name)).toEqual(['산 원두'])
    expect(data.cn_collections.map((c) => c.name)).toEqual(['성수동'])
    expect(data.cn_collection_cafes).toMatchObject([
      { collection_id: id, cafe_id: db.cn_cafes[0].id },
    ])
    expect(json.text).not.toContain('user_id')
    expect(json.text).not.toContain(FAKE_USER_ID)
    expect(data.cn_photos[0].storage_path).toBe('v/a.webp')
    expect(json.text).not.toContain('tn_')
    const kyoto = data.cn_cafes.find((c) => c.provider === 'google')!
    expect(kyoto).toMatchObject({ provider_place_id: 'ChIJ-soiree' })
    expect(kyoto).not.toHaveProperty('lat')
    expect(asked.every((t) => t.startsWith('cn_'))).toBe(true)

    db.failOn = { table: 'cn_drinks', method: 'GET' }
    await section.getByRole('button', { name: 'CSV로 받기' }).click()
    await expect(section.getByRole('alert')).toContainText('내보내지 못했어요')
    await expect(section.getByRole('button', { name: 'CSV로 받기' })).toBeEnabled()
  })
})

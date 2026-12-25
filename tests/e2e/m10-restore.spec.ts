import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { emptyDb, type FakeDb, insertRow, seedRecord } from './fakeDb'
import { expect, FAKE_USER, loginAsFake, setStoredTheme, test } from './fixtures'

/** 한국·일본 기록 한 잔씩, 원두, 산 원두, 컬렉션, 사진 두 장 */
function seeded(): FakeDb {
  const db = emptyDb()
  const bean = insertRow(db, 'cn_beans', { name: '구지' })
  const kr = seedRecord(db, {
    drink: { name: '서울 한 잔', bean_id: bean.id },
    photos: [
      {
        kind: 'drink',
        storage_path: `${FAKE_USER.id}/v/a.webp`,
        thumb_path: `${FAKE_USER.id}/v/at.webp`,
        is_cover: true,
      },
      {
        kind: 'cafe',
        storage_path: `${FAKE_USER.id}/v/lost.webp`,
        thumb_path: `${FAKE_USER.id}/v/lt.webp`,
      },
    ],
  })
  const jp = seedRecord(db, { drink: { name: '교토 한 잔' } })
  const visit = db.cn_visits.find((v) => v.id === jp.visitId)!
  Object.assign(
    db.cn_cafes.find((c) => c.id === visit.cafe_id)!,
    {
      name: '喫茶ソワレ',
      country: 'JP',
      provider: 'google',
      provider_place_id: 'ChIJ-soiree',
      lat: 35,
      lng: 135,
      coords_fetched_at: '2026-12-20T00:00:00Z',
    },
  )
  const krCafe = db.cn_visits.find((v) => v.id === kr.visitId)!.cafe_id
  insertRow(db, 'cn_bean_purchases', { cafe_id: krCafe, name: '산 원두' })
  const { id } = insertRow(db, 'cn_collections', { name: '성수동' })
  insertRow(db, 'cn_collection_cafes', { collection_id: id, cafe_id: krCafe })
  return db
}

const TABLES = [
  'cn_cafes',
  'cn_visits',
  'cn_beans',
  'cn_drinks',
  'cn_photos',
  'cn_bean_purchases',
  'cn_collections',
  'cn_collection_cafes',
] as const
const counts = (db: FakeDb) => TABLES.map((t) => db[t].length)

/** 백업을 받은 뒤 DB를 비웁니다 (기록을 모두 잃은 상황) */
async function backupThenLose(page: Page, db: FakeDb) {
  await page.goto('/settings')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'JSON으로 받기' }).click(),
  ])
  const buffer = await readFile(await file.path())
  for (const t of TABLES) (db[t] as unknown[]).length = 0
  return { name: 'coffee-note.json', mimeType: 'application/json', buffer }
}

type Upload = { name: string; mimeType: string; buffer: Buffer }
const section = (page: Page) => page.getByRole('region', { name: '백업 불러오기' })
async function pick(page: Page, file: Upload) {
  const chooser = page.waitForEvent('filechooser')
  await section(page).getByRole('button', { name: '백업 파일 고르기' }).click()
  await (await chooser).setFiles(file)
}

/** lost가 들어간 사진 파일은 서버에 없는 것으로 */
const losePhotoFile = (page: Page) =>
  page.route('**/storage/v1/object/sign/cn-photos', (route) => {
    const { paths } = route.request().postDataJSON() as { paths: string[] }
    return route.fulfill({
      json: paths.map((path) =>
        path.includes('lost')
          ? {
              path,
              signedURL: null,
              error: 'Either the object does not exist or you do not have access to it',
            }
          : { path, signedURL: `/object/sign/cn-photos/${path}?token=fake`, error: null },
      ),
    })
  })

test.describe('M10 백업 불러오기 (B-04)', () => {
  test('받은 백업으로 잃은 기록을 모두 되살리고, 다시 불러와도 겹치지 않는다', async ({ page }) => {
    const db = seeded()
    const before = counts(db)
    await loginAsFake(page, undefined, { db })
    await losePhotoFile(page)
    const file = await backupThenLose(page, db)

    await pick(page, file)
    await expect(section(page).getByRole('status')).toContainText(
      '더할 것: 기록 2잔, 매장 2곳, 원두 1개, 산 원두 1개, 컬렉션 1개, 컬렉션에 담은 매장 1곳, 사진 1장.',
    )
    // 누르기 전에는 아무것도 넣지 않습니다
    expect(db.cn_cafes).toHaveLength(0)

    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toHaveText(
      '불러왔어요: 기록 2잔, 매장 2곳, 원두 1개, 산 원두 1개, 컬렉션 1개, 컬렉션에 담은 매장 1곳, 사진 1장. 사진 1장은 파일이 남아 있지 않아 되살리지 못했어요.',
    )
    const after = [...before]
    after[TABLES.indexOf('cn_photos')] = 1
    expect(counts(db)).toEqual(after)
    // 구글 매장의 좌표는 다시 받고, 사진 경로에는 계정 폴더를 붙입니다
    expect(db.cn_cafes.find((c) => c.provider === 'google')).toMatchObject({
      lat: 35.0037,
      lng: 135.7697,
      user_id: FAKE_USER.id,
    })
    expect(db.cn_photos[0].storage_path).toBe(`${FAKE_USER.id}/v/a.webp`)

    await pick(page, file)
    await expect(section(page).getByRole('status')).toContainText('더할 수 있는 기록이 없어요.')
    expect(counts(db)).toEqual(after)
    await page.goto('/records')
    await expect(page.getByText('서울 한 잔').first()).toBeVisible()
    await expect(page.getByText('교토 한 잔').first()).toBeVisible()
  })

  test('있는 기록은 백업의 옛 내용으로 바꾸지 않고, 취소하면 그대로다', async ({ page }) => {
    const db = seeded()
    await loginAsFake(page, undefined, { db })
    const saved = structuredClone(db.cn_drinks)
    const file = await backupThenLose(page, db)
    const cafe = insertRow(db, 'cn_cafes', { name: '새 매장', country: 'KR', provider: 'manual' })
    const old = JSON.parse(file.buffer.toString()) as { cn_visits: { id: string }[] }
    const visit = insertRow(db, 'cn_visits', { ...old.cn_visits[0], cafe_id: cafe.id })
    const kept = saved.find((d) => d.visit_id === visit.id)!
    insertRow(db, 'cn_drinks', { ...kept, name: '그 뒤에 고친 이름' })

    await pick(page, file)
    await expect(section(page).getByRole('status')).toContainText('더할 것: 기록 1잔')
    await section(page).getByRole('button', { name: '취소' }).click()
    await expect(section(page).getByRole('button', { name: '백업 파일 고르기' })).toBeFocused()
    expect(db.cn_drinks).toHaveLength(1)

    await pick(page, file)
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toContainText('불러왔어요: 기록 1잔')
    expect(db.cn_drinks).toHaveLength(2)
    expect(db.cn_drinks.find((d) => d.id === kept.id)!.name).toBe('그 뒤에 고친 이름')
  })

  test('중간에 멈추면 알리고, 다시 불러오면 나머지만 들어간다', async ({ page }) => {
    const db = seeded()
    const before = counts(db)
    await loginAsFake(page, undefined, { db })
    const file = await backupThenLose(page, db)
    db.failOn = { table: 'cn_drinks', method: 'POST' }
    await pick(page, file)
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('alert')).toContainText('불러오다가 멈췄어요.')
    expect(db.cn_visits).toHaveLength(2)
    await expect(section(page).getByText('더할 것:')).toHaveCount(0)

    db.failOn = null
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toContainText('불러왔어요: 기록 2잔')
    expect(counts(db)).toEqual(before)
  })

  test('구글 매장의 위치를 받지 못하면 그 매장만 빼고 알린다', async ({ page }) => {
    const db = seeded()
    await loginAsFake(page, undefined, { db })
    const file = await backupThenLose(page, db)
    await page.route('**/functions/v1/cn-place-search', (route) =>
      route.fulfill({ status: 502, json: { error: 'upstream_failed' } }),
    )
    await pick(page, file)
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toContainText(
      '일본 매장 1곳과 그곳의 기록은 위치를 받지 못해 빠졌어요.',
    )
    expect(db.cn_drinks.map((d) => d.name)).toEqual(['서울 한 잔'])
  })

  test('구글에서 없어진 장소는 좌표 없이 직접 지정한 매장으로 남긴다', async ({ page }) => {
    const db = seeded()
    Object.assign(
      db.cn_cafes.find((c) => c.provider === 'google')!,
      { provider_place_id: 'gone' },
    )
    await loginAsFake(page, undefined, { db })
    await pick(page, await backupThenLose(page, db))
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toContainText('불러왔어요: 기록 2잔')
    const cafe = db.cn_cafes.find((c) => c.name === '喫茶ソワレ')!
    expect(cafe).toMatchObject({ provider: 'manual', provider_place_id: null })
    expect([cafe.lat ?? null, cafe.coords_fetched_at ?? null]).toEqual([null, null])
  })

  test('백업이 아닌 파일이면 알린다', async ({ page }) => {
    await loginAsFake(page)
    await page.goto('/settings')
    await pick(page, { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
    await expect(section(page).getByRole('alert')).toContainText('JSON 백업 파일이 아니에요')
    await expect(section(page).getByRole('button', { name: '불러오기', exact: true })).toHaveCount(
      0,
    )
  })

  for (const theme of ['roastery', 'lab', 'kissaten'])
    test(`더할 것을 보여 주는 화면: 가로 스크롤 없음, 접근성 위반 없음 (${theme})`, async ({
      page,
    }) => {
      await setStoredTheme(page, theme)
      const db = seeded()
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' }, { db })
      await pick(page, await backupThenLose(page, db))
      await expect(section(page).getByRole('status')).toContainText('더할 것:')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
    })
})

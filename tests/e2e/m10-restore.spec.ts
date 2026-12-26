import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import type { Page, Route } from '@playwright/test'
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
      '불러왔어요: 기록 2잔, 매장 2곳, 원두 1개, 산 원두 1개, 컬렉션 1개, 컬렉션에 담은 매장 1곳, 사진 1장. 사진 1장은 파일이 없거나 망가져 되살리지 못했어요.',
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
    await expect(section(page).getByRole('alert')).toContainText('커피 노트의 백업 파일이 아니에요')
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

/** 사진 저장소 대역: 올리고 받은 내용이 그대로 남습니다 */
async function photoStore(page: Page) {
  const files = new Map<string, Buffer>()
  const types = new Map<string, string>()
  await page.route('**/storage/v1/object/**', (route) => {
    const req = route.request()
    const path = decodeURIComponent(new URL(req.url()).pathname)
      .replace(/^.*\/storage\/v1\/object\//, '')
      .replace(/^cn-photos\//, '')
    if (path === 'sign/cn-photos') {
      const { paths } = req.postDataJSON() as { paths: string[] }
      return route.fulfill({
        json: paths.map((p) =>
          files.has(p)
            ? { path: p, signedURL: `/object/sign/cn-photos/${p}?token=fake`, error: null }
            : { path: p, signedURL: null, error: 'Either the object does not exist' },
        ),
      })
    }
    if (req.method() === 'GET') {
      const body = files.get(path)
      return body
        ? route.fulfill({ contentType: 'image/webp', body })
        : route.fulfill({
            status: 400,
            json: { statusCode: '404', error: 'not_found', message: 'Object not found' },
          })
    }
    if (files.has(path))
      return route.fulfill({ status: 400, json: { statusCode: '409', error: 'Duplicate' } })
    files.set(path, req.postDataBuffer()!)
    types.set(path, req.headers()['content-type'])
    return route.fulfill({ json: { Key: path, Id: path } })
  })
  return { files, types }
}

const PHOTO_FILES = ['a.webp', 'at.webp', 'lt.webp'].map((n) => `${FAKE_USER.id}/v/${n}`)

test.describe('M10 사진까지 백업 (B-04)', () => {
  /** 사진 한 장은 파일 둘 다 있고, 한 장은 보기용 파일이 이미 사라진 계정에서 ZIP을 받습니다 */
  async function zipBackup(page: Page) {
    const db = seeded()
    const store = await loginAsFake(page, undefined, { db }).then(() => photoStore(page))
    for (const path of PHOTO_FILES)
      store.files.set(path, Buffer.from(`사진 ${path.split('/').at(-1)}`))
    await page.goto('/settings')
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: '사진까지 받기' }).click(),
    ])
    expect(file.suggestedFilename()).toMatch(/^coffee-note-\d{4}-\d{2}-\d{2}\.zip$/)
    await expect(
      page.getByRole('region', { name: '데이터 내보내기' }).getByRole('status'),
    ).toHaveText(
      /^2잔의 기록과 사진 1장을 coffee-note-.*\.zip 파일\(0\.1MB\)로 만들었어요\. 사진 1장은 서버에 파일이 없어 담지 못했어요\.$/,
    )
    const buffer = await readFile(await file.path())
    return { db, ...store, zip: { name: 'b.zip', mimeType: 'application/zip', buffer } }
  }

  test('기록과 사진 파일을 모두 잃어도 ZIP으로 되살린다', async ({ page }) => {
    const { db, files, types, zip } = await zipBackup(page)
    expect(zip.buffer.includes(FAKE_USER.id + '/')).toBe(false)
    const saved = new Map(files)
    files.clear()
    for (const t of TABLES) (db[t] as unknown[]).length = 0

    await pick(page, zip)
    await expect(section(page).getByRole('status')).toContainText(
      '컬렉션에 담은 매장 1곳, 사진 1장.',
    )
    await expect(section(page).getByText('서버에 파일이 남아 있는 것만')).toHaveCount(0)
    expect(files.size).toBe(0)
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toContainText(
      '사진 1장. 사진 1장은 파일이 없거나',
    )

    for (const path of PHOTO_FILES.slice(0, 2)) {
      expect(files.get(path)).toEqual(saved.get(path))
      expect(types.get(path)).toBe('image/webp')
    }
    expect(files.size).toBe(2)
    expect(db.cn_photos.map((p) => p.storage_path)).toEqual([PHOTO_FILES[0]])
    await pick(page, zip)
    await expect(section(page).getByRole('status')).toContainText('더할 수 있는 기록이 없어요.')
  })

  test('기록은 있고 사진 파일만 사라졌으면 그 파일만 다시 올린다', async ({ page }) => {
    const { db, files, zip } = await zipBackup(page)
    const before = counts(db)
    const thumb = files.get(PHOTO_FILES[1])
    files.delete(PHOTO_FILES[0])

    await pick(page, zip)
    await expect(section(page).getByRole('status')).toContainText(
      '더할 것: 파일이 사라진 사진의 파일 1장.',
    )
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toHaveText(
      '불러왔어요: 파일이 사라진 사진의 파일 1장.',
    )
    expect(files.get(PHOTO_FILES[0])!.toString()).toBe('사진 a.webp')
    expect(files.get(PHOTO_FILES[1])).toBe(thumb)
    expect(counts(db)).toEqual(before)
  })

  test('사진을 올리다 끊기면 알리고, 다시 불러오면 이어서 들어간다', async ({ page }) => {
    const { db, files, zip } = await zipBackup(page)
    files.clear()
    for (const t of TABLES) (db[t] as unknown[]).length = 0
    const cut = (route: Route) =>
      route.request().method() === 'POST' ? route.abort() : route.fallback()
    await page.route('**/storage/v1/object/cn-photos/**', cut)
    await pick(page, zip)
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('alert')).toContainText('불러오다가 멈췄어요.')
    expect(db.cn_photos).toHaveLength(0)
    expect(db.cn_drinks).toHaveLength(2)

    await page.unroute('**/storage/v1/object/cn-photos/**', cut)
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toContainText('불러왔어요: 사진 1장.')
    expect(db.cn_photos).toHaveLength(1)
    expect(files.size).toBe(2)
  })

  test('사진을 받지 못하면 반쪽 파일을 만들지 않고 알린다', async ({ page }) => {
    const db = seeded()
    await loginAsFake(page, undefined, { db })
    await page.route('**/storage/v1/object/cn-photos/**', (route) => route.abort())
    await page.goto('/settings')
    let downloads = 0
    page.on('download', () => downloads++)
    await page.getByRole('button', { name: '사진까지 받기' }).click()
    const box = page.getByRole('region', { name: '데이터 내보내기' })
    await expect(box.getByText('사진 2장 중 0장')).toBeVisible()
    await expect(box.getByRole('alert')).toContainText('내보내지 못했어요', { timeout: 15_000 })
    expect(downloads).toBe(0)
  })

  test('받는 중에 로그인이 풀리면 사진이 없다고 하지 않고 실패로 알린다', async ({ page }) => {
    await loginAsFake(page, undefined, { db: seeded() })
    await photoStore(page)
    await page.goto('/settings')
    let downloads = 0
    page.on('download', () => downloads++)
    const button = page.getByRole('button', { name: '사진까지 받기' })
    await expect(button).toBeVisible()
    await page.evaluate(() => localStorage.clear())
    await button.click()
    await expect(
      page.getByRole('region', { name: '데이터 내보내기' }).getByRole('alert'),
    ).toContainText('로그인을 확인하고', { timeout: 15_000 })
    expect(downloads).toBe(0)
  })

  test('ZIP에서 썸네일만 망가졌으면 원래 사진은 되살린다', async ({ page }) => {
    const { db, files, zip } = await zipBackup(page)
    files.clear()
    for (const t of TABLES) (db[t] as unknown[]).length = 0
    zip.buffer[zip.buffer.indexOf('사진 at.webp')] ^= 1
    await pick(page, zip)
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toContainText('불러왔어요: 기록 2잔')
    expect(db.cn_photos).toHaveLength(1)
    expect([...files.keys()]).toEqual([PHOTO_FILES[0]])
  })

  test('ZIP에서 원래 사진이 망가졌으면 그 사진만 빼고 알린다', async ({ page }) => {
    const { db, files, zip } = await zipBackup(page)
    files.clear()
    for (const t of TABLES) (db[t] as unknown[]).length = 0
    zip.buffer[zip.buffer.indexOf('사진 a.webp')] ^= 1
    await pick(page, zip)
    await section(page).getByRole('button', { name: '불러오기', exact: true }).click()
    await expect(section(page).getByRole('status')).toContainText(
      '사진 2장은 파일이 없거나 망가져 되살리지 못했어요.',
    )
    expect(db.cn_drinks).toHaveLength(2)
    expect(db.cn_photos).toHaveLength(0)
    expect(files.size).toBe(0)
  })

  test('덜 받아진 ZIP이면 알린다', async ({ page }) => {
    const { zip } = await zipBackup(page)
    await pick(page, { ...zip, buffer: zip.buffer.subarray(0, zip.buffer.length - 30) })
    await expect(section(page).getByRole('alert')).toContainText('백업 ZIP 파일을 읽을 수 없어요.')
  })
})

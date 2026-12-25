import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

/** 임시 저장이 기기에 쓰일 시간 (입력을 멈춘 뒤 0.4초) */
const settle = (page: Page) => page.waitForTimeout(700)

/** 창이 올라오는 움직임이 끝난 뒤 접근성 점검 (움직이는 중에는 반투명이라 대비가 낮게 나옴) */
async function noViolations(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
}

/** 테스트용 사진: 브라우저 캔버스로 만든 PNG */
async function pngFile(page: Page) {
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 60
    c.height = 40
    c.getContext('2d')!.fillRect(10, 10, 20, 12)
    return c.toDataURL('image/png').split(',')[1]
  })
  return { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}

test.describe('M6 임시 저장 (R-06)', () => {
  test('빠른 기록을 쓰다 새로 열면 매장·사진까지 이어지고, 저장하면 사라진다', async ({ page }) => {
    const server = await loginAsFake(page)
    await page.goto('/new')
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    const picker = page.getByRole('dialog', { name: '매장 찾기' })
    await picker.getByRole('searchbox').fill('모노')
    await picker.getByRole('button', { name: /모노 로스터스/ }).click()
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('쓰다 만 커피')
    await dialog.getByRole('button', { name: /^4점 주기/ }).click()
    await dialog.locator('input[type=file]').setInputFiles(await pngFile(page))
    await expect(dialog.getByRole('img', { name: '음료 사진 1' })).toBeVisible()
    await settle(page)

    await page.reload()
    await expect(dialog.getByText('쓰던 기록을 이어서 보여 드려요.')).toBeVisible()
    await expect(dialog.getByText('모노 로스터스')).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: '무엇을 마셨나요?' })).toHaveValue(
      '쓰다 만 커피',
    )
    const img = dialog.locator('img[alt="음료 사진 1"]')
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true)
    await noViolations(page)

    await dialog.getByRole('button', { name: /저장/ }).click()
    await expect(dialog).toBeHidden()
    expect(server.db.cn_drinks).toMatchObject([{ name: '쓰다 만 커피', overall: 8 }])
    expect(server.db.cn_photos).toHaveLength(1)

    await page.goto('/new')
    await expect(dialog.getByRole('textbox', { name: '무엇을 마셨나요?' })).toHaveValue('')
    await expect(dialog.getByText('쓰던 기록을 이어서')).toHaveCount(0)
  })

  test('닫아도 남아 있고, 버리고 새로 쓰면 빈 양식이 된다', async ({ page }) => {
    await loginAsFake(page)
    await page.goto('/new')
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    const name = dialog.getByRole('textbox', { name: '무엇을 마셨나요?' })
    await name.fill('닫을 커피')
    // 0.4초를 기다리지 않고 바로 닫아도 남습니다
    await dialog.getByRole('button', { name: '닫기', exact: true }).click()
    await expect(dialog).toBeHidden()
    await page.goto('/new')
    await expect(name).toHaveValue('닫을 커피')
    await dialog.getByRole('button', { name: '버리고 새로 쓰기' }).click()
    await expect(name).toHaveValue('')
    await settle(page)
    await page.reload()
    await expect(name).toHaveValue('')
    await expect(dialog.getByText('쓰던 기록을 이어서')).toHaveCount(0)
  })

  test('구글 매장은 장소 ID만 남기고 다시 조회한다. 조회에 실패하면 쓰던 기록을 지키고 다시 시도', async ({
    page,
  }) => {
    const server = await loginAsFake(page)
    await page.goto('/new')
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    const picker = page.getByRole('dialog', { name: '매장 찾기' })
    await picker.getByRole('radio', { name: /일본/ }).check({ force: true })
    await picker.getByRole('searchbox').fill('ソワレ')
    await picker.getByRole('button', { name: /ソワレ/ }).click()
    await page
      .getByRole('dialog', { name: '매장 확인' })
      .getByRole('button', { name: '이 매장으로 정하기' })
      .click()
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('젤리 소다')
    await dialog.getByRole('button', { name: /^3점 주기/ }).click()
    await settle(page)
    const stored = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const open = indexedDB.open('cn-drafts')
          open.onsuccess = () => {
            const req = open.result.transaction('drafts').objectStore('drafts').getAll()
            req.onsuccess = () => resolve(JSON.stringify(req.result))
          }
        }),
    )
    expect(stored).toContain('ChIJ-soiree')
    expect(stored).not.toMatch(/"lat"|"address"|"components"/)

    server.db.failOn = { table: 'cn_cafes', method: 'GET' }
    await page.reload()
    await expect(page.getByRole('heading', { name: '쓰던 기록을 불러오지 못했어요' })).toBeVisible()
    server.db.failOn = null
    await page.getByRole('button', { name: '다시 시도' }).click()
    await expect(dialog.getByRole('textbox', { name: '무엇을 마셨나요?' })).toHaveValue('젤리 소다')
    await dialog.getByRole('button', { name: /저장/ }).click()
    await expect(dialog).toBeHidden()
    expect(server.db.cn_cafes).toMatchObject([
      { provider: 'google', provider_place_id: 'ChIJ-soiree', city: '교토' },
    ])
  })

  test('매장을 조회하지 못해 버리고 새로 쓰면, 앱을 벗어났다 와도 새로 쓴 내용이 남는다', async ({
    page,
  }) => {
    const db = emptyDb()
    seedRecord(db)
    const server = await loginAsFake(page, undefined, { db })
    await page.goto('/new')
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    await page.getByRole('dialog', { name: '매장 찾기' }).getByText('모노 로스터스').click()
    await settle(page)
    server.db.failOn = { table: 'cn_cafes', method: 'GET' }
    await page.reload()
    await page.getByRole('button', { name: '버리고 새로 쓰기' }).click()
    const name = dialog.getByRole('textbox', { name: '무엇을 마셨나요?' })
    await name.fill('새로 쓴 커피')
    server.db.failOn = null
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
    await settle(page)
    await expect(name).toHaveValue('새로 쓴 커피')
    await page.reload()
    await expect(name).toHaveValue('새로 쓴 커피')
  })

  test('빠른 기록 저장이 중간에 실패해도 사진을 잃지 않고 다시 저장한다', async ({ page }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/new?cafe=${rec.cafeId}`)
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('두 장')
    await dialog.getByRole('button', { name: /^4점 주기/ }).click()
    for (const n of [1, 2]) {
      await dialog.locator('input[type=file]').setInputFiles(await pngFile(page))
      await expect(dialog.getByRole('img', { name: new RegExp(`사진 ${n}$`) })).toBeVisible()
    }
    server.db.failOn = { table: 'cn_photos', method: 'POST', nth: 2 }
    await dialog.getByRole('button', { name: /\(저장\)/ }).click()
    await expect(dialog.getByRole('alert')).toContainText('저장하지 못했어요')
    server.db.failOn = null
    await dialog.getByRole('button', { name: /\(저장\)/ }).click()
    await expect(dialog).toBeHidden()
    expect(server.db.cn_photos).toHaveLength(2)
  })

  test('자세한 기록을 이어 쓰고, 그 사이 더한 잔을 지우지 않는다. 취소하면 버린다', async ({
    page,
  }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    const server = await loginAsFake(page, undefined, { db })
    const edit = `/visits/${rec.visitId}/edit`
    const memo = page.getByRole('textbox', { name: '방문 메모' })
    await page.goto(edit)
    await memo.fill('창가 자리')
    await settle(page)

    // 다른 기기에서 같은 방문에 한 잔을 더함
    insertRow(server.db, 'cn_drinks', { visit_id: rec.visitId, name: '케냐 AA', overall: 6 })
    await page.reload()
    await expect(memo).toHaveValue('창가 자리')
    await expect(page.getByText('그 사이 이 기록이 바뀌었으니')).toBeVisible()
    // 저장하지 않고 다시 열어도 계속 알립니다
    await memo.fill('창가 자리')
    await settle(page)
    await page.reload()
    await expect(page.getByText('그 사이 이 기록이 바뀌었으니')).toBeVisible()
    await expect(page.getByRole('region', { name: '2잔째 · 케냐 AA' })).toBeVisible()
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_drinks).toHaveLength(2)
    expect(server.db.cn_visits[0].memo).toBe('창가 자리')

    await page.goto(edit)
    await expect(page.getByText('쓰던 내용을 이어서')).toHaveCount(0)
    await memo.fill('버릴 메모')
    await settle(page)
    await page.getByRole('button', { name: '취소' }).click()
    await expect(page).toHaveURL(/\/drinks\//)
    await settle(page)
    await page.goto(edit)
    await expect(memo).toHaveValue('창가 자리')
    await expect(page.getByText('쓰던 내용을 이어서')).toHaveCount(0)
  })

  // 이 기기의 로그인은 서버 응답을 기다리지 않고 풀리므로, 응답이 없거나 끊겨도 지워져 있어야 합니다
  for (const network of ['정상', '응답 없음', '끊김'])
    test(`로그아웃하면 이 기기의 임시 저장을 지운다 (서버 ${network})`, async ({ page }) => {
      await loginAsFake(page)
      if (network !== '정상')
        await page.route('**/auth/v1/logout**', (route) =>
          network === '끊김' ? route.abort() : new Promise<void>(() => {}),
        )
      await page.goto('/new')
      const dialog = page.getByRole('dialog', { name: '빠른 기록' })
      await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('남기지 않을 커피')
      await settle(page)
      await page.goto('/settings')
      await page.getByRole('button', { name: '로그아웃' }).click()
      await expect(page).toHaveURL(/\/login/)
      // 가짜 로그인 정보는 페이지를 열 때마다 다시 들어가므로 같은 계정으로 다시 열린 것과 같습니다
      await page.goto('/new')
      await expect(dialog.getByRole('textbox', { name: '무엇을 마셨나요?' })).toHaveValue('')
    })
})

test.describe('M6 원두 재사용 (R-07)·원두 상세 (L-05)', () => {
  function seedTwo() {
    const db = emptyDb()
    const bean = insertRow(db, 'cn_beans', {
      name: '구지 함벨라',
      roaster: '모노',
      origin_country: '에티오피아',
      process: 'washed',
      is_blend: null,
    })
    const first = seedRecord(db, {
      visit: { is_detailed: true },
      drink: { bean_id: bean.id, intensity: { acidity: 4, body: 2 } },
    })
    const second = seedRecord(db, {
      cafe: { name: '영도 브루바', provider_place_id: '1002', city: '부산' },
      visit: { visited_at: '2026-12-18' },
      drink: { name: '오늘의 필터', overall: 7 },
    })
    return { db, bean, first, second }
  }

  test('마셨던 원두를 골라 같은 원두로 묶고, 원두 상세에서 비교한다', async ({ page }) => {
    const { db, bean, first, second } = seedTwo()
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${second.visitId}/edit`)
    await page.getByText('원두 정보').click()
    await page.getByRole('button', { name: '마셨던 원두에서 고르기' }).click()
    const picker = page.getByRole('dialog', { name: '마셨던 원두에서 고르기' })
    await picker.getByRole('searchbox').fill('에티오피아')
    await noViolations(page)
    // 검색 칸에서 Enter를 눌러도 뒤의 양식이 저장되지 않습니다
    await picker.getByRole('searchbox').press('Enter')
    await picker.getByRole('button', { name: /구지 함벨라/ }).click()
    await expect(picker).toBeHidden()
    await expect(page.getByRole('textbox', { name: '원두 이름' })).toHaveValue('구지 함벨라')
    await expect(page.getByText('다른 기록 1잔과 함께 쓰는 원두예요.')).toBeVisible()
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_beans).toHaveLength(1)
    expect(server.db.cn_drinks.map((d) => d.bean_id)).toEqual([bean.id, bean.id])

    await page.getByRole('link', { name: '이 원두로 마신 기록 모아 보기' }).click()
    await expect(page.getByRole('heading', { name: '구지 함벨라', level: 1 })).toBeVisible()
    const table = page.getByRole('region', { name: '기록 비교표' })
    await expect(table.getByRole('columnheader')).toHaveText([/영도 브루바/, /모노 로스터스/])
    await expect(table.getByRole('row', { name: /^점수/ })).toContainText(/3\.5.*4\.5/)
    await expect(table.getByRole('row', { name: /^산미/ })).toContainText(/–.*4 ·/)
    await expect(table.getByRole('row', { name: /^쓴맛/ })).toHaveCount(0)

    // 한 기록을 지워도 다른 기록이 쓰는 원두는 남습니다
    await page.goto(`/drinks/${second.drinkId}`)
    await page.getByRole('button', { name: '지우기' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '지우기' }).click()
    await expect(page).toHaveURL(/\/$/)
    expect(server.db.cn_beans).toHaveLength(1)
    expect(server.db.cn_drinks).toMatchObject([{ id: first.drinkId, bean_id: bean.id }])
  })

  test('이어 쓴 기록을 저장해도 그 사이 다른 기록에서 고친 원두를 되돌리지 않는다', async ({
    page,
  }) => {
    const { db, bean, second } = seedTwo()
    const server = await loginAsFake(page, undefined, { db })
    const edit = `/visits/${second.visitId}/edit`
    await page.goto(edit)
    await page.getByText('원두 정보').click()
    await page.getByRole('button', { name: '마셨던 원두에서 고르기' }).click()
    await page
      .getByRole('dialog', { name: '마셨던 원두에서 고르기' })
      .getByRole('button', { name: /구지 함벨라/ })
      .click()
    await settle(page)
    Object.assign(server.db.cn_beans[0], { process: 'natural', roaster_notes: ['딸기'] })
    await page.goto(edit)
    await page.getByRole('textbox', { name: '로스터리' }).fill('모노 로스터스')

    // 저장하는 동안에는 화면을 떠날 수 없습니다
    await page.route('**/rest/v1/cn_beans*', async (route) => {
      await new Promise((r) => setTimeout(r, 800))
      await route.fallback()
    })
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page.getByRole('button', { name: '취소' })).toBeDisabled()
    await page.getByRole('link', { name: '← 돌아가기' }).click()
    await expect(page).toHaveURL(/\/edit$/)

    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_beans).toMatchObject([
      { id: bean.id, process: 'natural', roaster_notes: ['딸기'], roaster: '모노 로스터스' },
    ])
    expect(server.db.cn_drinks[1].bean_id).toBe(bean.id)
  })

  test('원두만 저장되고 실패한 뒤 원래 값으로 되돌려 저장하면 되돌린 값이 남는다', async ({
    page,
  }) => {
    const { db, first } = seedTwo()
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${first.visitId}/edit`)
    const roaster = page.getByRole('textbox', { name: '로스터리' })
    const save = page.getByRole('button', { name: '자세한 기록 저장' })
    await roaster.fill('다른 로스터리')
    server.db.failOn = { table: 'cn_visits', method: 'PATCH' }
    await save.click()
    await expect(page.getByRole('alert').filter({ hasText: '저장하지 못했어요' })).toBeVisible()
    expect(server.db.cn_beans[0].roaster).toBe('다른 로스터리')
    server.db.failOn = null
    await roaster.fill('모노')
    await save.click()
    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_beans[0].roaster).toBe('모노')
  })

  test('이 잔만 따로 적으면 다른 기록의 원두는 그대로, 원두를 빼면 연결만 끊는다', async ({
    page,
  }) => {
    const { db, bean, second } = seedTwo()
    db.cn_drinks[1].bean_id = bean.id
    const server = await loginAsFake(page, undefined, { db })
    const edit = `/visits/${second.visitId}/edit`
    await page.goto(edit)
    await page.getByRole('button', { name: '이 잔만 따로 적기' }).click()
    await page.getByRole('textbox', { name: '원두 이름' }).fill('구지 내추럴')
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_beans.map((b) => b.name)).toEqual(['구지 함벨라', '구지 내추럴'])

    // 이제 혼자 쓰는 원두라 빼면 원두도 지워집니다
    await page.goto(edit)
    await page.getByRole('button', { name: '원두 빼기' }).click()
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_beans.map((b) => b.name)).toEqual(['구지 함벨라'])
    expect(server.db.cn_drinks[1].bean_id).toBeNull()
  })
})

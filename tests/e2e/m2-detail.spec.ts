import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { emptyDb, seedRecord } from './fakeDb'
import { cardRole, expect, recentList, loginAsFake, setStoredTheme, test } from './fixtures'

const THEMES = ['roastery', 'lab', 'kissaten'] as const

async function quickRecord(page: Page) {
  await page.goto('/new')
  const dialog = page.getByRole('dialog', { name: '빠른 기록' })
  await dialog.getByRole('button', { name: '매장 찾기' }).click()
  const picker = page.getByRole('dialog', { name: '매장 찾기' })
  await picker.getByRole('searchbox', { name: '매장 이름이나 동네' }).fill('모노')
  await picker.getByRole('button', { name: /모노 로스터스/ }).click()
  await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('에티오피아 구지')
  await dialog.getByRole('button', { name: /^4점 주기/ }).click()
  return dialog
}

test.describe('M2 자세한 기록', () => {
  test('빠른 기록 → 자세히 쓰기 → 바디 ⓘ에서 3단계 확인 → 저장하면 보완 필요 배지가 사라진다', async ({
    page,
  }, info) => {
    const server = await loginAsFake(page)
    const dialog = await quickRecord(page)
    await dialog.getByRole('button', { name: '자세히 쓰기' }).click()

    await expect(page).toHaveURL(/\/visits\/[\w-]+\/edit\?drink=/)
    await expect(page.getByRole('heading', { name: '자세한 기록', level: 1 })).toBeVisible()
    await expect(page.getByText('모노 로스터스 ·')).toBeVisible()

    // 원두 정보
    await page.getByText('원두 정보').click()
    await page.getByRole('textbox', { name: '원두 이름' }).fill('구지 함벨라')
    await page.getByRole('button', { name: '워시드' }).click()
    await page.getByRole('button', { name: '라이트' }).click()

    // 강도: 바디 3단계 → 도움말에서 3단계가 강조됨
    const body = page.getByRole('radiogroup', { name: '바디' })
    await body.getByRole('radio', { name: '3단계, 저지방 우유' }).click()
    await expect(page.getByText('저지방 우유', { exact: true }).first()).toBeVisible()
    const helpButton = page.getByRole('button', { name: '바디 도움말 열기' })
    await helpButton.click()
    const sheet = page.getByRole('dialog', { name: '바디 도움말' })
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('[aria-current="true"]')).toContainText('저지방 우유')
    await sheet.getByRole('button', { name: '도움말 닫기' }).click()
    await expect(sheet).toBeHidden()
    await expect(helpButton).toBeFocused()

    await body.getByRole('radio', { name: '3단계, 저지방 우유' }).press('ArrowRight')
    await expect(body.getByRole('radio', { name: '4단계, 전지방 우유' })).toBeChecked()

    // 질 체크·향미·재주문
    await page
      .getByRole('group', { name: '바디의 느낌' })
      .getByRole('button', { name: '실키함' })
      .click()
    await page
      .getByRole('group', { name: '향미 큰 범주' })
      .getByRole('button', { name: /^꽃/ })
      .click()
    await page
      .getByRole('group', { name: '꽃 세부 향미' })
      .getByRole('button', { name: '자스민' })
      .click()
    await page.getByRole('textbox', { name: '직접 적는 향미' }).fill('복숭아 아이스티')
    await page.getByRole('button', { name: '직접 적는 향미 더하기' }).click()
    await page
      .getByRole('group', { name: '다시 주문할래요?' })
      .getByRole('button', { name: '예' })
      .click()

    // 매장 평가
    await page
      .getByRole('group', { name: '분위기' })
      .getByRole('button', { name: /^4점 주기/ })
      .click()
    await page
      .getByRole('group', { name: '다시 올래요?' })
      .getByRole('button', { name: '예' })
      .click()
    await page.getByRole('button', { name: '조용함' }).click()

    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\/[\w-]+$/)
    await expect(page.getByText('빠른 기록만 있어요')).toHaveCount(0)

    const db = server.db
    expect(db.cn_visits[0]).toMatchObject({
      is_detailed: true,
      rating_mood: 8,
      rating_seat: null,
      revisit: 'yes',
    })
    expect(db.cn_cafes[0].tags).toEqual(['조용함'])
    expect(db.cn_beans).toHaveLength(1)
    expect(db.cn_beans[0]).toMatchObject({
      name: '구지 함벨라',
      process: 'washed',
      roast_level: 'light',
    })
    expect(db.cn_drinks[0]).toMatchObject({
      bean_id: db.cn_beans[0].id,
      intensity: { body: 4 },
      type_scores: {},
      qualities: ['body.silky'],
      flavor_tags: ['꽃 · 자스민', '복숭아 아이스티'],
      reorder: 'yes',
    })

    await page.goto('/')
    await expect(
      recentList(page).getByRole(cardRole(info), { name: /모노 로스터스/ }),
    ).not.toContainText('보완 필요')
  })

  test('음료 유형을 바꾸면 평가 항목이 바뀌고, 그 유형에 없는 값은 저장하지 않는다', async ({
    page,
  }) => {
    const db = emptyDb()
    const rec = seedRecord(db, { drink: { intensity: { body: 2, acidity: 4 } } })
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit`)

    await expect(page.getByRole('radiogroup', { name: '바디' })).toBeVisible()
    await expect(
      page.getByRole('radiogroup', { name: '바디' }).getByRole('radio', { checked: true }),
    ).toHaveAccessibleName('2단계, 진한 차')
    await page
      .getByRole('group', { name: '음료 유형' })
      .getByRole('button', { name: '우유 음료' })
      .click()
    await expect(page.getByRole('heading', { name: /우유 음료 평가/ })).toBeVisible()
    await expect(page.getByRole('radiogroup', { name: '바디' })).toHaveCount(0)
    await page
      .getByRole('radiogroup', { name: '거품 질감' })
      .getByRole('radio', { name: '4단계, 곱고 부드러움' })
      .click()

    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(new RegExp(`/drinks/${rec.drinkId}$`))
    expect(server.db.cn_drinks[0]).toMatchObject({
      drink_type: 'milk',
      intensity: {},
      type_scores: { foam: 4 },
      qualities: [],
    })
  })

  test('한 방문에 잔을 더하고 음료 사진을 그 잔에 연결한다 (R-03)', async ({ page }) => {
    const db = emptyDb()
    const rec = seedRecord(db, {
      photos: [
        {
          kind: 'drink',
          storage_path: 'u/v/a.webp',
          thumb_path: 'u/v/a_thumb800.webp',
          is_cover: true,
        },
      ],
    })
    db.cn_photos[0].drink_id = rec.drinkId
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit`)

    await page.getByRole('button', { name: '+ 같은 방문에 한 잔 더하기' }).click()
    const second = page.getByRole('region', { name: /^2잔째/ })
    await expect(second).toBeVisible()
    // 필수 항목이 비면 저장하지 않고 그 칸으로
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(second.getByRole('alert').first()).toContainText('무엇을 마셨는지')
    await expect(second.getByRole('textbox', { name: /음료 이름/ })).toBeFocused()

    await second.getByRole('textbox', { name: /음료 이름/ }).fill('케냐 AA')
    await second.getByRole('button', { name: /^3점 주기/ }).click()
    await page
      .getByRole('combobox', { name: '사진 1의 잔' })
      .selectOption({ label: '2잔째 · 케냐 AA' })
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\//)

    const drinks = server.db.cn_drinks
    expect(drinks).toHaveLength(2)
    expect(drinks[1]).toMatchObject({ name: '케냐 AA', overall: 6, visit_id: rec.visitId })
    expect(server.db.cn_photos[0].drink_id).toBe(drinks[1].id)
  })

  test('잔을 빼면 그 잔과 원두를 지우고, 남은 잔은 그대로', async ({ page }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    const bean = {
      id: '00000000-0000-4000-8000-0000000b0001',
      name: '케냐',
      varieties: [],
      roaster_notes: [],
    }
    db.cn_beans.push(bean)
    db.cn_drinks.push({
      ...db.cn_drinks[0],
      id: '00000000-0000-4000-8000-0000000d0002',
      seq: 2,
      name: '케냐 AA',
      bean_id: bean.id,
      created_at: '2030-01-01T00:00:00Z',
    })
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit`)
    await page
      .getByRole('region', { name: /^2잔째/ })
      .getByRole('button', { name: '이 잔 빼기' })
      .click()
    await expect(page.getByRole('region', { name: /^2잔째/ })).toHaveCount(0)
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_drinks.map((d) => d.name)).toEqual(['에티오피아 구지'])
    expect(server.db.cn_beans).toHaveLength(0)
  })

  test('저장이 실패하면 쓴 내용이 남고, 다시 저장해도 새 잔이 두 번 생기지 않는다', async ({
    page,
  }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit`)
    await page.getByRole('button', { name: '+ 같은 방문에 한 잔 더하기' }).click()
    const second = page.getByRole('region', { name: /^2잔째/ })
    await second.getByRole('textbox', { name: /음료 이름/ }).fill('케냐 AA')
    await second.getByRole('button', { name: /^3점 주기/ }).click()

    server.db.failOn = { table: 'cn_visits', method: 'PATCH' }
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page.getByRole('alert').filter({ hasText: '저장하지 못했어요' })).toBeVisible()
    await expect(second.getByRole('textbox', { name: /음료 이름/ })).toHaveValue('케냐 AA')
    expect(server.db.cn_visits[0].is_detailed).toBe(false)

    server.db.failOn = null
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_drinks).toHaveLength(2)
    expect(server.db.cn_visits[0].is_detailed).toBe(true)
  })

  test('입문 모드를 끄면 한 줄 힌트를 숨기고 ⓘ만 남긴다', async ({ page }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    await loginAsFake(
      page,
      { theme: 'roastery', beginner_mode: false, default_country: 'KR' },
      { db },
    )
    await page.goto(`/visits/${rec.visitId}/edit`)
    await expect(page.getByRole('button', { name: '바디 도움말 열기' })).toBeVisible()
    await expect(page.getByText('입에 머금었을 때 느껴지는 무게감과 질감이에요.')).toHaveCount(0)
  })

  test('입문 모드면 한 줄 힌트가 보이고, 가공 방식 칩을 길게 누르면 짧은 설명이 나온다', async ({
    page,
  }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit`)
    await expect(page.getByText('입에 머금었을 때 느껴지는 무게감과 질감이에요.')).toBeVisible()

    await page.getByText('원두 정보').click()
    const washed = page.getByRole('button', { name: '워시드' })
    await washed.hover()
    await page.mouse.down()
    await page.waitForTimeout(700)
    await page.mouse.up()
    await expect(page.getByRole('tooltip').filter({ hasText: '물로 씻어 말리는' })).toBeVisible()
    // 길게 누른 것은 고르기가 아님
    await expect(washed).toHaveAttribute('aria-pressed', 'false')
  })

  test('빠른 기록 이름 칸에서 Enter를 누르면 그냥 저장하고 홈으로 닫힌다 (자세히 쓰기 아님)', async ({
    page,
  }) => {
    const server = await loginAsFake(page)
    const dialog = await quickRecord(page)
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).press('Enter')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page).toHaveURL(/\/$/)
    expect(server.db.cn_drinks).toHaveLength(1)
  })

  test('저장한 뒤 곧바로 다시 열면 방금 저장한 값이 보인다', async ({ page }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit?drink=${rec.drinkId}`)
    await page
      .getByRole('radiogroup', { name: '바디' })
      .getByRole('radio', { name: '2단계, 진한 차' })
      .click()
    await page.getByRole('button', { name: '+ 같은 방문에 한 잔 더하기' }).click()
    const second = page.getByRole('region', { name: /^2잔째/ })
    await second.getByRole('textbox', { name: /음료 이름/ }).fill('케냐 AA')
    await second.getByRole('button', { name: /^3점 주기/ }).click()
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(new RegExp(`/drinks/${rec.drinkId}$`))

    await page.getByRole('link', { name: '자세한 기록 고치기' }).click()
    await expect(
      page
        .getByRole('radiogroup', { name: '바디' })
        .first()
        .getByRole('radio', { name: '2단계, 진한 차' }),
    ).toBeChecked()
    await expect(page.getByRole('region', { name: '2잔째 · 케냐 AA' })).toBeVisible()
  })

  test('저장 실패 뒤 새로 더한 잔을 빼고 다시 저장하면 그 잔은 남지 않는다', async ({ page }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit`)
    await page.getByRole('button', { name: '+ 같은 방문에 한 잔 더하기' }).click()
    const second = page.getByRole('region', { name: /^2잔째/ })
    await second.getByRole('textbox', { name: /음료 이름/ }).fill('케냐 AA')
    await second.getByRole('button', { name: /^3점 주기/ }).click()
    server.db.failOn = { table: 'cn_visits', method: 'PATCH' }
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page.getByRole('alert').filter({ hasText: '저장하지 못했어요' })).toBeVisible()
    expect(server.db.cn_drinks).toHaveLength(2)

    server.db.failOn = null
    await second.getByRole('button', { name: '이 잔 빼기' }).click()
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(/\/drinks\//)
    expect(server.db.cn_drinks.map((d) => d.name)).toEqual(['에티오피아 구지'])
  })

  test('연 잔을 빼고 저장하면 남은 잔의 상세로 간다', async ({ page }) => {
    const db = emptyDb()
    const rec = seedRecord(db)
    const otherId = '00000000-0000-4000-8000-0000000d0009'
    db.cn_drinks.push({
      ...db.cn_drinks[0],
      id: otherId,
      seq: 9,
      name: '케냐 AA',
      created_at: '2030-01-01T00:00:00Z',
    })
    await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit?drink=${rec.drinkId}`)
    await page
      .getByRole('region', { name: /^1잔째/ })
      .getByRole('button', { name: '이 잔 빼기' })
      .click()
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(new RegExp(`/drinks/${otherId}$`))
    await expect(page.getByRole('heading', { level: 1 })).toContainText('케냐 AA')
  })

  test('기록을 지우면 원두 정보도 지우고, 빠른 고치기로 유형을 바꾸면 맞지 않는 평가 값을 지운다', async ({
    page,
  }) => {
    const db = emptyDb()
    db.cn_beans.push({
      id: '00000000-0000-4000-8000-0000000b0001',
      name: '구지',
      varieties: [],
      roaster_notes: [],
    })
    const rec = seedRecord(db, {
      visit: { is_detailed: true },
      drink: {
        bean_id: '00000000-0000-4000-8000-0000000b0001',
        intensity: { body: 2 },
        qualities: ['body.silky'],
      },
    })
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/drinks/${rec.drinkId}/edit`)
    await page
      .getByRole('group', { name: '음료 유형' })
      .getByRole('button', { name: '라떼·우유' })
      .click()
    await page.getByRole('button', { name: '고친 내용 저장' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    expect(server.db.cn_drinks[0]).toMatchObject({
      drink_type: 'milk',
      intensity: {},
      qualities: [],
    })

    await page.getByRole('button', { name: '지우기' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '지우기' }).click()
    await expect(page).toHaveURL(/\/$/)
    expect(server.db.cn_beans).toHaveLength(0)
  })

  for (const theme of THEMES) {
    test(`자세한 기록과 도움말 시트 접근성 (${theme})`, async ({ page }, info) => {
      const db = emptyDb()
      const rec = seedRecord(db, { drink: { intensity: { body: 2 } } })
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' }, { db })
      await page.goto(`/visits/${rec.visitId}/edit`)
      await expect(page.getByRole('heading', { name: '자세한 기록', level: 1 })).toBeVisible()
      await page.screenshot({ path: info.outputPath(`visit-edit-${theme}.png`), fullPage: true })
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

      await page.getByRole('button', { name: '바디 도움말 열기' }).click()
      await expect(page.getByRole('dialog', { name: '바디 도움말' })).toBeVisible()
      await page.waitForTimeout(350) // 시트가 올라오는 움직임(0.25초)이 끝난 뒤
      await page.screenshot({ path: info.outputPath(`help-${theme}.png`) })
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    })
  }
})

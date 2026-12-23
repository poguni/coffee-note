import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

/** 창이 올라오는 움직임이 끝난 뒤 접근성 점검 */
async function noViolations(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
}

function beanRecord() {
  const db = emptyDb()
  const bean = insertRow(db, 'cn_beans', {
    name: '구지 함벨라',
    process: 'washed',
    roaster_notes: ['자스민', '레몬', '캐러멜'],
  })
  const rec = seedRecord(db, { drink: { bean_id: bean.id, intensity: { body: 2 }, overall: 9 } })
  return { db, rec }
}

test.describe('M6 배우기', () => {
  test('블라인드 기록: 컵 노트를 가리고 고른 뒤 공개해 비교하고, 상세에도 보인다 (E-07)', async ({
    page,
  }) => {
    const { db, rec } = beanRecord()
    await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit?drink=${rec.drinkId}`)
    const notes = page.getByRole('list', { name: '로스터 컵 노트' })
    await expect(notes).toBeVisible()
    await page.getByRole('button', { name: '컵 노트 가리고 먼저 고르기' }).click()
    await expect(notes).toHaveCount(0)
    await expect(page.getByText('캐러멜', { exact: true })).toHaveCount(0)
    const reveal = page.getByRole('button', { name: '공개하고 비교하기' })
    await expect(reveal).toBeDisabled()
    await page.getByRole('button', { name: '꽃', exact: true }).click()
    await page.getByRole('button', { name: '자스민', exact: true }).click()
    await page.getByRole('button', { name: /^시트러스/ }).click()
    await page.getByRole('button', { name: '오렌지', exact: true }).click()

    // 앱을 닫았다 열어도 가린 채로 이어집니다
    await page.waitForTimeout(700)
    await page.reload()
    await expect(page.getByText('쓰던 내용을 이어서 보여 드려요.', { exact: false })).toBeVisible()
    await expect(notes).toHaveCount(0)

    await reveal.click()
    await expect(notes).toBeVisible()
    await expect(page.getByText('컵 노트 3개 중 1개가 같고, 1개는 같은 계열이에요.')).toBeVisible()
    await noViolations(page)

    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(`/drinks/${rec.drinkId}`)
    const compared = page.getByRole('region', { name: '블라인드 비교' })
    await expect(compared.getByRole('listitem')).toHaveText([
      /자스민.*같아요/,
      /레몬.*같은 계열/,
      /캐러멜.*이번엔 못 느낌/,
    ])
    expect(db.cn_drinks[0].blind_tags).toEqual(['꽃 · 자스민', '시트러스 · 오렌지'])
  })

  test('같은 원두 두 잔: 한 잔에서 가리면 다른 잔도 가리고, 이미 고른 향미는 비교에서 뺀다', async ({
    page,
  }) => {
    const { db, rec } = beanRecord()
    db.cn_drinks[0].flavor_tags = ['단맛 · 꿀']
    insertRow(db, 'cn_drinks', {
      visit_id: rec.visitId,
      bean_id: db.cn_beans[0].id,
      name: '두 번째 잔',
      overall: 8,
    })
    await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit?drink=${rec.drinkId}`)
    const notes = page.getByRole('list', { name: '로스터 컵 노트' })
    await expect(notes).toHaveCount(2)
    const first = page.getByRole('region', { name: /^1잔째/ })
    await first.getByRole('button', { name: '컵 노트 가리고 먼저 고르기' }).click()
    await expect(notes).toHaveCount(0)
    await expect(
      first.getByText('이미 골라 둔 향미 1개는 비교에서 빼요.', { exact: false }),
    ).toBeVisible()
    await expect(first.getByRole('button', { name: '공개하고 비교하기' })).toBeDisabled()
    await first.getByRole('button', { name: '그만두기' }).click()
    await expect(notes).toHaveCount(2)

    // 공개하지 않고 저장해도 새로 고른 향미만 남습니다
    await first.getByRole('button', { name: '컵 노트 가리고 먼저 고르기' }).click()
    await first.getByRole('button', { name: '꽃', exact: true }).click()
    await first.getByRole('button', { name: '장미', exact: true }).click()
    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(`/drinks/${rec.drinkId}`)
    expect(db.cn_drinks[0]).toMatchObject({
      flavor_tags: ['단맛 · 꿀', '꽃 · 장미'],
      blind_tags: ['꽃 · 장미'],
    })
    expect(db.cn_beans[0].roaster_notes).toEqual(['자스민', '레몬', '캐러멜'])
  })

  test('로그인하지 않아도 용어 상세가 열린다', async ({ page }) => {
    await page.goto('/glossary/siphon')
    await expect(page.getByRole('article', { name: '사이펀' })).toBeVisible()
    await expect(page.getByText('내 기록에서는')).toHaveCount(0)
  })

  test('질문에 답하면 향미를 추천하고 고른 것만 더한다 (E-08)', async ({ page }) => {
    const { db, rec } = beanRecord()
    await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit?drink=${rec.drinkId}`)
    const open = page.getByRole('button', { name: '표현이 어려우면 질문으로 찾기' })
    await open.click()
    const dialog = page.getByRole('dialog', { name: '질문으로 향미 찾기' })
    await dialog.getByRole('button', { name: '새콤하거나 과일 같아요' }).click()
    const question = dialog.getByRole('heading', { level: 3 })
    await expect(question).toHaveText('레몬처럼 새콤했나요, 사과처럼 산뜻했나요?')
    await expect(question).toBeFocused()
    await dialog.getByRole('button', { name: /청?사과·포도처럼/ }).click()
    await dialog.getByRole('button', { name: '앞 질문으로' }).click()
    await dialog.getByRole('button', { name: '레몬·오렌지처럼 새콤해요' }).click()
    await dialog.getByRole('button', { name: '새콤하면서 달아요' }).click()
    await dialog.getByRole('button', { name: '시트러스 · 유자' }).click()
    await noViolations(page)
    await dialog.getByRole('button', { name: '고른 향미 더하기' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(open).toBeFocused()
    await expect(page.getByRole('list', { name: '고른 향미' }).getByRole('listitem')).toHaveText([
      /시트러스 · 유자/,
    ])
  })

  test('처음 시음 가이드: 처음 쓰는 기기에서 한 번 뜨고, 설정에서 다시 본다 (H-05)', async ({
    page,
  }) => {
    await loginAsFake(page, undefined, { firstRun: true })
    // 빠른 기록을 바로 열면 가이드가 가리지 않습니다
    await page.goto('/new')
    await expect(page.getByRole('dialog', { name: '빠른 기록' })).toBeVisible()
    const guide = page.getByRole('dialog', { name: '커피를 맛보는 5단계' })
    await expect(guide).toHaveCount(0)

    await page.goto('/')
    await expect(guide.getByRole('heading', { name: /향 맡기/ })).toBeFocused()
    await noViolations(page)
    for (const title of [/조금 식히기/, /입안 전체로/, /큰 범주부터/, /정답은 없어요/]) {
      await guide.getByRole('button', { name: '다음' }).click()
      await expect(guide.getByRole('heading', { name: title })).toBeFocused()
    }
    await guide.getByRole('button', { name: '시작하기' }).click()
    await expect(guide).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { name: '아직 기록한 커피가 없어요' })).toBeVisible()
    await expect(guide).toHaveCount(0)

    await page.goto('/settings')
    await page.getByRole('button', { name: '가이드 보기' }).click()
    await expect(guide).toBeVisible()
    await guide.getByRole('button', { name: '건너뛰기' }).click()
    await expect(guide).toHaveCount(0)
  })

  test('기록이 이미 있으면 가이드가 저절로 뜨지 않는다', async ({ page }) => {
    const { db } = beanRecord()
    await loginAsFake(page, undefined, { db, firstRun: true })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: '최근 기록' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('용어를 두 번 열면 용어 사전 위에 보이고, 내 기록에서는을 함께 보여 준다 (H-06·H-08)', async ({
    page,
  }) => {
    const { db, rec } = beanRecord()
    const server = await loginAsFake(page, undefined, { db })
    await page.goto(`/drinks/${rec.drinkId}`)
    await page.getByRole('button', { name: '워시드' }).click()
    const sheet = page.getByRole('dialog', { name: '워시드 도움말' })
    await expect(sheet.getByText('워시드 1잔, 평균 4.5점이에요.')).toBeVisible()
    await expect.poll(() => server.settings?.help_counts).toEqual({ washed: 1 })

    await page.goto('/glossary/washed')
    await expect(page.getByRole('article', { name: '워시드' })).toContainText(
      '워시드 1잔, 평균 4.5점이에요.',
    )
    await expect.poll(() => server.settings?.help_counts).toEqual({ washed: 2 })
    // 다른 설정은 그대로 둡니다
    expect(server.settings).toMatchObject({ theme: 'roastery', beginner_mode: true })

    await page.goto('/glossary')
    const often = page.getByRole('navigation', { name: '자주 열어 본 용어' })
    await expect(often.getByRole('link')).toHaveText(['워시드'])
    await page.getByRole('searchbox', { name: /용어 검색/ }).fill('사이펀')
    await expect(often).toHaveCount(0)
    await expect(page.getByRole('tabpanel').getByRole('link', { name: /^사이펀/ })).toBeVisible()
  })
})

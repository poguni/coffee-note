import AxeBuilder from '@axe-core/playwright'
import { emptyDb, seedRecord } from './fakeDb'
import { expect, loginAsFake, setStoredTheme, test } from './fixtures'

for (const theme of ['roastery', 'lab', 'kissaten'])
  test(`한 줄 감상: 예시 문장을 골라 넣고 고쳐 쓴다 (${theme})`, async ({ page }) => {
    await setStoredTheme(page, theme)
    await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' })
    await page.goto('/new')
    const note = page.getByRole('textbox', { name: '한 줄 감상' })
    const open = page.getByRole('button', { name: '예시 문장에서 고르기' })
    const examples = page.getByRole('dialog', { name: '한 줄 감상 예시' })
    await open.click()
    await expect(examples.getByRole('listitem')).toHaveCount(20)
    await expect
      .poll(() =>
        page.evaluate(
          () => document.getAnimations().filter((a) => a.playState === 'running').length,
        ),
      )
      .toBe(0)
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
    // 닫기만 하면 바뀌지 않고, 쓰던 기록 창은 그대로
    await page.keyboard.press('Escape')
    await expect(examples).toHaveCount(0)
    await expect(open).toBeFocused()
    await expect(note).toHaveValue('')

    await open.click()
    await examples.getByRole('button', { name: /구운 땅콩처럼/ }).click()
    await expect(note).toHaveValue('구운 땅콩처럼 고소해서 편하게 마시기 좋았다.')
    await expect(note).toBeFocused()
    await page.keyboard.type(' 또 마시고 싶다.')
    // 이미 쓴 글은 지우지 않고 뒤에 붙임
    await open.click()
    await examples.getByRole('button', { name: /끝맛이 깨끗해서/ }).click()
    await expect(note).toHaveValue(
      '구운 땅콩처럼 고소해서 편하게 마시기 좋았다. 또 마시고 싶다. 끝맛이 깨끗해서 금세 또 한 모금 마시고 싶어졌다.',
    )
    // 200자를 넘기는 문장은 고를 수 없음
    await note.fill('가'.repeat(190))
    await open.click()
    await expect(examples.getByRole('button', { name: /구운 땅콩처럼/ })).toBeDisabled()
    await expect(examples).toContainText('감상은 200자까지')
  })

test('자세한 기록에서도 예시 문장을 골라 저장한다', async ({ page }) => {
  const db = emptyDb()
  const { visitId, drinkId } = seedRecord(db, { drink: { note: null } })
  await loginAsFake(page, undefined, { db })
  await page.goto(`/visits/${visitId}/edit?drink=${drinkId}`)
  await page.getByRole('button', { name: '예시 문장에서 고르기' }).click()
  await page.getByRole('button', { name: /다크초콜릿처럼/ }).click()
  await expect(page.getByRole('textbox', { name: '한 줄 감상' })).toBeFocused()
  await page.getByRole('button', { name: '자세한 기록 저장' }).click()
  await expect.poll(() => db.cn_drinks[0].note).toBe('다크초콜릿처럼 진하고 달콤쌉싸름했다.')
})

import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

test('배지: 내 취향에서 열어 받은 날과 남은 수를 보고, 기록을 더하면 배지를 받는다', async ({
  page,
}) => {
  const db = emptyDb()
  const { cafeId } = seedRecord(db, { visit: { visited_at: '2026-03-02' } })
  const addDrink = (n: number) => {
    const visit = insertRow(db, 'cn_visits', {
      cafe_id: cafeId,
      visited_at: `2026-04-${String(n).padStart(2, '0')}`,
    })
    insertRow(db, 'cn_drinks', { visit_id: visit.id, name: `${n}번째 잔`, overall: 8 })
  }
  for (let n = 2; n <= 9; n += 1) addDrink(n)
  await loginAsFake(page, undefined, { db })
  await page.goto('/taste')
  await page.getByRole('link', { name: '수집 배지 0/20' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('수집 배지')
  const drinks = page.getByRole('region', { name: '기록한 잔' })
  await expect(drinks).toContainText('지금 9잔 · 다음 배지까지 1잔')
  await expect(drinks.getByRole('listitem').first()).toContainText('아직')
  await expect(page.getByRole('region', { name: '한국 카페' })).toContainText('지금 1곳')

  addDrink(10)
  await page.reload()
  await expect(page.getByText('배지 20개 가운데 1개를 모았어요.')).toBeVisible()
  await expect(drinks.getByRole('listitem').first()).toContainText('2026.04.10')
  await expect(drinks).toContainText('다음 배지까지 40잔')
})

test('배지: 기록이 없으면 첫 기록을 권하고 목표를 미리 보여 준다', async ({ page }) => {
  await loginAsFake(page)
  await page.goto('/taste/badges')
  await expect(page.getByText('아직 기록이 없어요')).toBeVisible()
  await expect(page.getByRole('region')).toHaveCount(7)
})

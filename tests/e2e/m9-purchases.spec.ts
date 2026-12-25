import AxeBuilder from '@axe-core/playwright'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

test.describe('M9 원두 구매 기록', () => {
  test('매장 상세에서 산 원두를 적고, 모아 보고, 고치고, 지운다', async ({ page }) => {
    const db = emptyDb()
    const { cafeId } = seedRecord(db)
    const jp = seedRecord(db, { cafe: { name: '喫茶ソワレ', name_alias: '소와레', country: 'JP' } })
    insertRow(db, 'cn_bean_purchases', {
      cafe_id: jp.cafeId,
      name: '교토 블렌드',
      purchased_on: '2026-11-01',
      price: 1500,
      currency: 'JPY',
    })
    await loginAsFake(page, undefined, { db })
    await page.goto(`/cafes/${cafeId}`)
    const section = page.getByRole('region', { name: '여기서 산 원두' })
    await expect(section).not.toContainText('교토 블렌드')
    await section.getByRole('button', { name: '산 원두 적기' }).click()
    const name = section.getByRole('textbox', { name: '원두 이름' })
    await expect(name).toBeFocused()
    await section.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(section.getByRole('alert')).toHaveText('원두 이름을 적어 주세요.')
    await name.fill('구지 함벨라')
    await section.getByLabel('구매일').fill('')
    await section.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(section.getByRole('alert')).toContainText('구매일을 오늘까지의')
    await section.getByLabel('구매일').fill('2099-01-01')
    await section.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(section.getByRole('alert')).toContainText('구매일을 오늘까지의')
    await section.getByLabel('구매일').fill('2026-12-14')
    // 로스팅 날짜를 쓰다 말면 빈 값으로 저장하지 않고 알림
    await section.getByLabel('로스팅 날짜').press('1')
    await section.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(section.getByRole('alert')).toContainText('로스팅 날짜를')
    await section.getByLabel('로스팅 날짜').fill('2026-12-10')
    await section.getByLabel('가격 (원').fill('18,000')
    await section.getByLabel('용량').fill('200')
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
    await section.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(section.getByRole('status')).toHaveText('산 원두를 적었어요.')
    await expect(section.getByRole('listitem')).toContainText('18,000원 · 200g · 100g에 9,000원')
    await expect(section.getByRole('listitem')).toContainText('2026.12.14 구매 · 2026.12.10 로스팅')
    await expect(section.getByRole('button', { name: '산 원두 적기' })).toBeFocused()
    expect(db.cn_bean_purchases[1]).toMatchObject({ cafe_id: cafeId, currency: 'KRW', memo: null })

    await section.getByRole('button', { name: '구지 함벨라 고치기' }).click()
    await section.getByLabel('메모').fill('핸드드립용')
    await section.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(section.getByRole('listitem')).toContainText('핸드드립용')
    await expect(section.getByRole('button', { name: '구지 함벨라 고치기' })).toBeFocused()

    await page.goto('/taste')
    await page.getByRole('link', { name: '산 원두 보기' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('산 원두')
    const items = page.getByRole('main').getByRole('listitem')
    await expect(items).toHaveText([/구지 함벨라/, /교토 블렌드.*소와레/])
    await expect(page.getByRole('main')).toContainText('원두 지출 (원)18,000원')
    await expect(page.getByRole('main')).toContainText('원두 지출 (엔)1,500엔')

    await items.first().getByRole('link', { name: '모노 로스터스' }).click()
    await section.getByRole('button', { name: '구지 함벨라 지우기' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '지우기' }).click()
    await expect(section.getByRole('status')).toHaveText('구매 기록을 지웠어요.')
    await expect(section.getByRole('listitem')).toHaveCount(0)
    await expect(section.getByRole('button', { name: '산 원두 적기' })).toBeFocused()
    expect(db.cn_bean_purchases).toHaveLength(1)
  })

  test('저장하지 못하면 쓰던 내용을 그대로 두고 알려 준다', async ({ page }) => {
    const db = emptyDb()
    const { cafeId } = seedRecord(db)
    db.failOn = { table: 'cn_bean_purchases', method: 'POST', nth: 1 }
    await loginAsFake(page, undefined, { db })
    await page.goto(`/cafes/${cafeId}`)
    await page.getByRole('button', { name: '산 원두 적기' }).click()
    const name = page.getByRole('textbox', { name: '원두 이름' })
    await name.fill('구지')
    await page.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(page.getByRole('alert')).toContainText('저장하지 못했어요')
    await expect(name).toHaveValue('구지')
    await page.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(page.getByText('산 원두를 적었어요.')).toBeVisible()
    expect(db.cn_bean_purchases).toHaveLength(1)
  })

  test('고치는 사이 다른 기기에서 지웠으면 쓰던 내용을 두고 알려 준다', async ({ page }) => {
    const db = emptyDb()
    const { cafeId } = seedRecord(db)
    insertRow(db, 'cn_bean_purchases', { cafe_id: cafeId, name: '구지' })
    await loginAsFake(page, undefined, { db })
    await page.goto(`/cafes/${cafeId}`)
    await page.getByRole('button', { name: '구지 고치기' }).click()
    const name = page.getByRole('textbox', { name: '원두 이름' })
    await name.fill('구지 함벨라')
    db.cn_bean_purchases = []
    const reloaded = page.waitForResponse(
      (r) => r.request().method() === 'GET' && r.url().includes('cn_bean_purchases'),
    )
    await page.getByRole('button', { name: '구매 기록 저장' }).click()
    await expect(page.getByRole('alert')).toContainText('이미 지운 기록이에요')
    await reloaded
    await expect(name).toHaveValue('구지 함벨라')
    await page.getByRole('button', { name: '취소' }).click()
    await expect(page.getByRole('button', { name: '산 원두 적기' })).toBeFocused()
  })

  test('한 기록을 고친 뒤 다른 기록을 지우면 초점은 적기 버튼으로 간다', async ({ page }) => {
    const db = emptyDb()
    const { cafeId } = seedRecord(db)
    for (const name of ['구지', '산토스'])
      insertRow(db, 'cn_bean_purchases', { cafe_id: cafeId, name })
    await loginAsFake(page, undefined, { db })
    await page.goto(`/cafes/${cafeId}`)
    await page.getByRole('button', { name: '구지 고치기' }).click()
    await page.getByRole('button', { name: '취소' }).click()
    await expect(page.getByRole('button', { name: '구지 고치기' })).toBeFocused()
    await page.getByRole('button', { name: '산토스 지우기' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '지우기' }).click()
    await expect(page.getByText('구매 기록을 지웠어요.')).toBeVisible()
    await expect(page.getByRole('button', { name: '산 원두 적기' })).toBeFocused()
  })

  test('산 원두가 있는 가 보고 싶은 카페를 빼도 매장과 구매 기록은 남는다', async ({ page }) => {
    const db = emptyDb()
    const cafe = insertRow(db, 'cn_cafes', {
      name: '전주 카페',
      country: 'KR',
      city: '전주',
      provider: 'kakao',
      provider_place_id: '9',
      lat: 35.8,
      lng: 127.1,
      is_wishlist: true,
    })
    insertRow(db, 'cn_bean_purchases', { cafe_id: cafe.id, name: '전주 블렌드' })
    await loginAsFake(page, undefined, { db })
    await page.goto('/wishlist')
    await page.getByRole('button', { name: '전주 카페 빼기' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '빼기', exact: true }).click()
    await expect(page.getByText('‘전주 카페’을(를) 뺐어요.')).toBeVisible()
    expect(db.cn_cafes[0]).toMatchObject({ name: '전주 카페', is_wishlist: false })
    // 마신 기록이 없어도 모아 보기로 갈 수 있음
    await page.goto('/taste')
    await page.getByRole('link', { name: '산 원두 보기' }).click()
    await expect(page.getByRole('main')).toContainText('전주 블렌드')
  })
})

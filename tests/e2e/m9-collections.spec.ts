import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

/** 다녀온 매장 2곳(서울 성수동, 교토)과 가 보고 싶은 매장 1곳(전주) */
function threeCafes() {
  const db = emptyDb()
  const mono = seedRecord(db).cafeId
  const soiree = seedRecord(db, {
    cafe: {
      name: '喫茶ソワレ',
      name_alias: '소와레',
      country: 'JP',
      city: '교토',
      district: null,
      address: null,
    },
  }).cafeId
  const jeonju = String(
    insertRow(db, 'cn_cafes', {
      name: '전주 카페',
      country: 'KR',
      city: '전주',
      provider: 'kakao',
      provider_place_id: '9',
      lat: 35.8,
      lng: 127.1,
      is_wishlist: true,
    }).id,
  )
  return { db, mono, soiree, jeonju }
}
/** 대화상자가 올라오는 움직임이 끝난 뒤에 잽니다 (움직이는 중에는 반투명) */
async function axe(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0)
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
}

test.describe('M9 지역 컬렉션', () => {
  test('만들고, 매장을 골라 담고 빼고, 이름을 고치고, 지운다', async ({ page }) => {
    const { db, mono, soiree, jeonju } = threeCafes()
    await loginAsFake(page, undefined, { db })
    await page.goto('/map?tab=kr')
    await page.getByRole('link', { name: '지역 컬렉션' }).click()
    await expect(page.getByRole('main')).toContainText('아직 컬렉션이 없어요')
    await page.getByRole('button', { name: '컬렉션 만들기' }).click()
    const dialog = page.getByRole('dialog')
    const name = dialog.getByRole('textbox', { name: '컬렉션 이름' })
    await expect(name).toBeFocused()
    await name.fill('  ')
    await name.press('Enter')
    await expect(dialog.getByRole('alert')).toHaveText('컬렉션 이름을 적어 주세요.')
    await axe(page)
    await name.fill(' 카페 투어 ')
    await name.press('Enter')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('카페 투어')
    await expect(dialog).toHaveCount(0)

    // 지역으로 찾아 고르면, 찾는 말을 바꿔도 고른 것이 남음
    await page.getByRole('button', { name: '매장 고르기' }).click()
    const search = dialog.getByRole('searchbox', { name: '매장 찾기' })
    await search.fill('성수동')
    await expect(dialog.getByRole('listitem')).toHaveText([
      /모노 로스터스.*서울 성동구 성수동 · 다녀온 곳/,
    ])
    await dialog.getByRole('checkbox', { name: /모노 로스터스/ }).check()
    await search.fill('소와레')
    await dialog.getByRole('checkbox', { name: /소와레/ }).check()
    await search.fill('')
    await dialog.getByRole('checkbox', { name: /전주 카페.*가 보고 싶은 곳/ }).check()
    await expect(dialog.getByRole('status')).toHaveText('3곳 · 3곳 고름')
    await axe(page)
    await dialog.getByRole('button', { name: '저장' }).click()
    await expect(page.getByText('담은 매장을 저장했어요.')).toBeVisible()
    await expect(page.getByRole('button', { name: '매장 고르기' })).toBeFocused()
    const items = page.getByRole('list', { name: '담긴 매장' }).getByRole('listitem')
    await expect(items).toHaveText([/모노 로스터스/, /전주 카페/, /소와레/])
    expect(db.cn_collection_cafes.map((x) => x.cafe_id)).toEqual([mono, jeonju, soiree])
    await axe(page)

    await page.getByRole('button', { name: '매장 고르기' }).click()
    await dialog.getByRole('checkbox', { name: /모노 로스터스/ }).uncheck()
    await dialog.getByRole('button', { name: '저장' }).click()
    await expect(items).toHaveText([/전주 카페/, /소와레/])
    expect(db.cn_collection_cafes.map((x) => x.cafe_id)).toEqual([jeonju, soiree])

    await page.getByRole('button', { name: '이름 고치기' }).click()
    await expect(name).toHaveValue('카페 투어')
    await name.fill('교토와 전주')
    await dialog.getByRole('button', { name: '이름 저장' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('교토와 전주')
    await expect(page.getByRole('button', { name: '이름 고치기' })).toBeFocused()

    await page.getByRole('link', { name: '← 지역 컬렉션' }).click()
    await page.getByRole('link', { name: /교토와 전주.*매장 2곳 · 다녀온 곳 1곳/ }).click()
    await items.last().getByRole('link').click()
    await expect(page).toHaveURL(`/cafes/${soiree}`)
    await page.goBack()

    await page.getByRole('button', { name: '지우기' }).click()
    await dialog.getByRole('button', { name: '지우기' }).click()
    await expect(page).toHaveURL('/collections')
    await expect(page.getByRole('main')).toContainText('아직 컬렉션이 없어요')
    expect(db.cn_collection_cafes).toHaveLength(0)
    expect(db.cn_cafes).toHaveLength(3)
  })

  test('저장하지 못하면 고른 것을 그대로 두고, 다시 저장하면 이어진다', async ({ page }) => {
    const { db, mono, jeonju } = threeCafes()
    const { id } = insertRow(db, 'cn_collections', { name: '여행' })
    insertRow(db, 'cn_collection_cafes', { collection_id: id, cafe_id: mono })
    // 담기는 되고 빼기만 한 번 실패
    db.failOn = { table: 'cn_collection_cafes', method: 'DELETE', nth: 1 }
    await loginAsFake(page, undefined, { db })
    await page.goto(`/collections/${id}`)
    await page.getByRole('button', { name: '매장 고르기' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('checkbox', { name: /모노 로스터스/ }).uncheck()
    await dialog.getByRole('checkbox', { name: /전주 카페/ }).check()
    await dialog.getByRole('button', { name: '저장' }).click()
    await expect(dialog.getByRole('alert')).toContainText('저장하지 못했어요')
    await expect(dialog.getByRole('checkbox', { name: /전주 카페/ })).toBeChecked()
    await dialog.getByRole('button', { name: '저장' }).click()
    await expect(dialog).toHaveCount(0)
    expect(db.cn_collection_cafes.map((x) => x.cafe_id)).toEqual([jeonju])
  })

  test('일부만 저장된 뒤 고른 것을 되돌려도, 저장하면 고른 대로 된다', async ({ page }) => {
    const { db, mono } = threeCafes()
    const { id } = insertRow(db, 'cn_collections', { name: '여행' })
    insertRow(db, 'cn_collection_cafes', { collection_id: id, cafe_id: mono })
    db.failOn = { table: 'cn_collection_cafes', method: 'DELETE', nth: 1 }
    await loginAsFake(page, undefined, { db })
    await page.goto(`/collections/${id}`)
    await page.getByRole('button', { name: '매장 고르기' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('checkbox', { name: /모노 로스터스/ }).uncheck()
    await dialog.getByRole('checkbox', { name: /전주 카페/ }).check()
    await dialog.getByRole('button', { name: '저장' }).click()
    await expect(dialog.getByRole('alert')).toBeVisible()
    expect(db.cn_collection_cafes).toHaveLength(2)
    await dialog.getByRole('checkbox', { name: /모노 로스터스/ }).check()
    await dialog.getByRole('checkbox', { name: /전주 카페/ }).uncheck()
    await dialog.getByRole('button', { name: '저장' }).click()
    await expect(dialog).toHaveCount(0)
    expect(db.cn_collection_cafes.map((x) => x.cafe_id)).toEqual([mono])
  })

  test('고르는 사이 매장이 지워지면, 다시 저장할 때 나머지가 담긴다', async ({ page }) => {
    const { db, mono, soiree, jeonju } = threeCafes()
    db.cn_cafes.find((c) => c.id === jeonju)!.wish_visited = true
    const { id } = insertRow(db, 'cn_collections', { name: '여행' })
    insertRow(db, 'cn_collection_cafes', { collection_id: id, cafe_id: soiree })
    await loginAsFake(page, undefined, { db })
    await page.goto(`/collections/${id}`)
    await page.getByRole('button', { name: '매장 고르기' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('checkbox', { name: /모노 로스터스/ }).check()
    // 기록 없이 '다녀왔어요'만 누른 곳도 다녀온 곳
    await dialog.getByRole('checkbox', { name: /전주 카페.*다녀온 곳/ }).check()
    db.cn_cafes = db.cn_cafes.filter((c) => c.id !== jeonju)
    await dialog.getByRole('button', { name: '저장' }).click()
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(dialog.getByRole('status')).toHaveText('2곳 · 2곳 고름')
    await dialog.getByRole('button', { name: '저장' }).click()
    await expect(dialog).toHaveCount(0)
    expect(db.cn_collection_cafes.map((x) => x.cafe_id)).toEqual([soiree, mono])
  })

  test('가 보고 싶은 곳에서 빼면 컬렉션에서도 빠지고, 없는 컬렉션은 알려 준다', async ({
    page,
  }) => {
    const { db, jeonju } = threeCafes()
    const { id } = insertRow(db, 'cn_collections', { name: '여행' })
    insertRow(db, 'cn_collection_cafes', { collection_id: id, cafe_id: jeonju })
    await loginAsFake(page, undefined, { db })
    await page.goto('/collections')
    await expect(page.getByRole('main')).toContainText('매장 1곳')
    // 새로 고치지 않고 옮겨 가도 바뀐 매장 수가 보임
    await page.evaluate(() => {
      history.pushState({}, '', '/wishlist')
      dispatchEvent(new PopStateEvent('popstate'))
    })
    await page.getByRole('button', { name: '전주 카페 빼기' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '빼기', exact: true }).click()
    await expect(page.getByText('‘전주 카페’을(를) 뺐어요.')).toBeVisible()
    await page.getByRole('link', { name: '지역 컬렉션' }).click()
    await expect(page.getByRole('main')).toContainText('매장 0곳')
    await page.goto('/collections/no-such')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('컬렉션을 찾지 못했어요')
  })
})

import AxeBuilder from '@axe-core/playwright'
import { emptyDb, insertRow, seedRecord, type FakeDb } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

/** 구글에서 찾아 저장한 교토 매장 (주소는 저장하지 않음, 구현 계획 M3-0) */
const KYOTO_CAFE = {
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

/** 한국(카카오) 한 곳, 일본(구글) 한 곳을 다녀온 DB */
function twoCountries(): { db: FakeDb; kr: string; jp: string } {
  const db = emptyDb()
  const kr = seedRecord(db)
  const jp = seedRecord(db, {
    cafe: KYOTO_CAFE,
    visit: { visited_at: '2024-01-15' },
    drink: { name: '젤리 소다', overall: 8 },
  })
  return { db, kr: kr.drinkId, jp: jp.drinkId }
}

test.describe('M3 한일 지도와 가 보고 싶은 카페', () => {
  test('교토 카페를 가 보고 싶은 곳에 담으면 일본 탭에 점선 핀이 생기고, 기록을 남기면 방문 핀으로 바뀐다', async ({
    page,
  }) => {
    const server = await loginAsFake(page)
    await page.goto('/wishlist')
    await expect(page.getByRole('heading', { name: '아직 담아 둔 카페가 없어요' })).toBeVisible()

    await page.getByRole('button', { name: '매장 찾아 담기' }).click()
    const picker = page.getByRole('dialog', { name: '가 보고 싶은 카페 찾기' })
    await picker.getByRole('radio', { name: /일본/ }).check()
    await picker.getByRole('searchbox', { name: '매장 이름이나 동네' }).fill('喫茶')
    await picker.getByRole('button', { name: /喫茶ソワレ/ }).click()
    const confirm = page.getByRole('dialog', { name: '매장 확인' })
    await confirm.getByRole('textbox', { name: '한국어 별칭 (선택)' }).fill('소와레')
    await confirm.getByRole('button', { name: '이 매장 담기' }).click()

    await expect(page.getByRole('status').filter({ hasText: '담았어요' })).toHaveText(
      '‘喫茶ソワレ’을(를) 가 보고 싶은 카페에 담았어요.',
    )
    expect(server.db.cn_cafes).toHaveLength(1)
    expect(server.db.cn_cafes[0]).toMatchObject({
      name: '喫茶ソワレ',
      name_alias: '소와레',
      is_wishlist: true,
      provider: 'google',
      provider_place_id: 'ChIJ-soiree',
    })
    expect(server.db.cn_cafes[0].address).toBeUndefined()
    // 나라와 지역 탭에 보여 줌
    const japan = page.getByRole('group', { name: '일본 지역' })
    await expect(japan.getByRole('button', { name: '교토 1' })).toBeVisible()
    await expect(page.getByText('소와레 · 교토 真町')).toBeVisible()

    // 일본 탭: 구글 지도 위 점선 핀
    await page.goto('/map?tab=jp')
    await expect(page.getByRole('tab', { name: /일본/ })).toHaveAttribute('aria-selected', 'true')
    const pin = page.getByRole('button', { name: '소와레, 喫茶ソワレ, 교토 真町, 가 보고 싶은 곳' })
    await expect(pin).toBeVisible()
    await expect(pin.locator('..')).toHaveAttribute('data-wish', 'true')
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'true')
    const card = page.getByRole('article', { name: '喫茶ソワレ' })
    await expect(card.getByRole('link', { name: '구글 지도에서 열기' })).toHaveAttribute(
      'href',
      /google\.com\/maps.*ChIJ-soiree/,
    )
    expect(
      await new AxeBuilder({ page }).analyze().then((r) => r.violations.map((v) => v.id)),
    ).toEqual([])

    // 켜고 끄기
    const toggle = page.getByRole('button', { name: '가 보고 싶은 곳', exact: true })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(pin).toBeHidden()
    await toggle.click()
    await expect(pin).toBeVisible()

    // 기록 남기기: 그 매장을 골라 둔 채 빠른 기록이 열림
    await pin.click()
    await card.getByRole('link', { name: '기록 남기기' }).click()
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await expect(dialog.getByText('소와레', { exact: false })).toBeVisible()
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('젤리 소다')
    await dialog.getByRole('button', { name: /^4점 주기/ }).click()
    await dialog.getByRole('button', { name: /저장/ }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    expect(server.db.cn_cafes).toHaveLength(1)
    expect(server.db.cn_cafes[0].is_wishlist).toBe(false)
    expect(server.db.cn_visits[0].cafe_id).toBe(server.db.cn_cafes[0].id)

    // 방문 핀으로 바뀌고, 가 보고 싶은 카페 목록에서는 빠짐
    await page.goto('/map?tab=jp')
    const visited = page.getByRole('button', { name: '소와레, 喫茶ソワレ, 교토 真町, 방문 1회' })
    await expect(visited).toBeVisible()
    await expect(visited.locator('..')).not.toHaveAttribute('data-wish')
    await page.goto('/wishlist')
    await expect(page.getByRole('heading', { name: '아직 담아 둔 카페가 없어요' })).toBeVisible()
  })

  test('이미 다녀온 매장은 담지 않고 알려 주며, 목록에서 빼면 방문 없는 매장은 지워진다', async ({
    page,
  }) => {
    const db = emptyDb()
    seedRecord(db) // 모노 로스터스 (카카오 1001) 방문 기록
    insertRow(db, 'cn_cafes', { ...KYOTO_CAFE, name_alias: null, is_wishlist: true })
    const server = await loginAsFake(page, undefined, { db })
    await page.goto('/wishlist')

    await page.getByRole('button', { name: '매장 찾아 담기' }).click()
    const picker = page.getByRole('dialog', { name: '가 보고 싶은 카페 찾기' })
    // 담기 모드에서는 저장한 매장 목록을 보여 주지 않음
    await expect(picker.getByRole('heading', { name: '저장한 매장' })).toBeHidden()
    await picker.getByRole('searchbox', { name: '매장 이름이나 동네' }).fill('모노')
    await picker.getByRole('button', { name: /모노 로스터스/ }).click()
    await expect(page.getByRole('status').filter({ hasText: '다녀온' })).toHaveText(
      '‘모노 로스터스’은(는) 이미 다녀온 매장이에요. 지도에서 볼 수 있어요.',
    )
    expect(server.db.cn_cafes.find((c) => c.provider === 'kakao')?.is_wishlist).toBe(false)

    await page.getByRole('button', { name: '喫茶ソワレ 빼기' }).click()
    const ask = page.getByRole('dialog', { name: '가 보고 싶은 카페에서 뺄까요?' })
    await ask.getByRole('button', { name: '빼기' }).click()
    await expect(page.getByRole('heading', { name: '아직 담아 둔 카페가 없어요' })).toBeVisible()
    expect(server.db.cn_cafes.map((c) => c.name)).toEqual(['모노 로스터스'])
  })

  test('한국 탭은 카카오맵에 한국 매장만, 일본·전체 탭은 테마의 지도 ID로 구글 지도를 그리고 마지막 탭을 기억한다', async ({
    page,
  }) => {
    const { db, kr } = twoCountries()
    const server = await loginAsFake(page, undefined, { db })
    await page.goto('/map')

    // 마지막 탭이 없으면 기본 국가(한국) 탭
    const krTab = page.getByRole('tab', { name: /한국/ })
    await expect(krTab).toHaveAttribute('aria-selected', 'true')
    await expect(krTab).toContainText('카카오맵')
    const kakao = page.locator('[data-fake-map]')
    const monoPin = kakao.getByRole('button', {
      name: /^모노 로스터스, 서울 성수, 방문 1회, 평균 4\.5점$/,
    })
    await expect(monoPin).toBeVisible()
    // 구글에서 찾은 일본 매장은 카카오맵에 그리지 않음
    await expect(page.getByRole('button', { name: /喫茶ソワレ, 교토/ })).toHaveCount(0)

    await monoPin.click()
    const card = page.getByRole('article', { name: '모노 로스터스' })
    await expect(card.getByRole('link', { name: '카카오맵에서 열기' })).toHaveAttribute(
      'href',
      'https://place.map.kakao.com/1001',
    )
    await expect(card.getByRole('link', { name: '기록 보기' })).toHaveAttribute(
      'href',
      `/drinks/${kr}`,
    )
    expect(
      await new AxeBuilder({ page }).analyze().then((r) => r.violations.map((v) => v.id)),
    ).toEqual([])

    // 방향키로 탭 이동: 일본 탭은 구글 지도 (로스터리 지도 ID)
    await krTab.focus()
    await page.keyboard.press('ArrowRight')
    const jpTab = page.getByRole('tab', { name: /일본/ })
    await expect(jpTab).toHaveAttribute('aria-selected', 'true')
    await expect(jpTab).toBeFocused()
    await expect(page).toHaveURL(/\/map\?tab=jp$/)
    const google = page.locator('[data-fake-gmap]')
    await expect(google).toHaveAttribute('data-fake-gmap', 'e2e-map-roastery')
    await expect(google.getByRole('button', { name: /^소와레, 喫茶ソワレ/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /^모노 로스터스/ })).toHaveCount(0)
    await expect.poll(() => server.settings?.last_map_tab).toBe('jp')

    // 전체 탭: 두 나라 모두
    await page.keyboard.press('Home')
    await expect(page.getByRole('tab', { name: /전체/ })).toHaveAttribute('aria-selected', 'true')
    await expect(google.getByRole('button', { name: /^소와레, 喫茶ソワレ/ })).toBeVisible()
    await expect(google.getByRole('button', { name: /^모노 로스터스/ })).toBeVisible()
    await expect(page.getByText('한국 1곳 · 일본 1곳')).toBeVisible()

    // 다시 열면 마지막으로 본 탭(전체)
    await expect.poll(() => server.settings?.last_map_tab).toBe('all')
    await page.goto('/map')
    await expect(page.getByRole('tab', { name: /전체/ })).toHaveAttribute('aria-selected', 'true')
  })

  test('데스크톱 홈: 지도 패널의 핀을 누르면 아래 한 잔 상세 패널이 그 매장의 최근 한 잔으로 바뀐다', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'desktop', '데스크톱 화면에만 있는 패널')
    const { db } = twoCountries()
    await loginAsFake(page, undefined, { db })
    await page.goto('/')
    const panel = page.getByRole('region', { name: '원두 지도' })
    await expect(panel).toBeVisible()
    await panel.getByRole('tab', { name: /전체/ }).click()
    await panel.getByRole('button', { name: /^소와레, 喫茶ソワレ/ }).click()
    await expect(page.getByRole('heading', { level: 2, name: /젤리 소다/ })).toBeVisible()
    await panel.getByRole('button', { name: /^모노 로스터스/ }).click()
    await expect(page.getByRole('heading', { level: 2, name: /에티오피아 구지/ })).toBeVisible()
  })

  test('구글 매장 좌표가 25일보다 오래되면 앱을 열 때 장소 ID로 다시 받는다', async ({ page }) => {
    const db = emptyDb()
    const old = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString()
    seedRecord(db, { cafe: { ...KYOTO_CAFE, lat: 30, lng: 130, coords_fetched_at: old } })
    seedRecord(db) // 카카오 매장은 다시 받지 않음
    const server = await loginAsFake(page, undefined, { db })
    await page.goto('/')
    await expect
      .poll(() => server.db.cn_cafes.find((c) => c.provider === 'google')?.lat)
      .toBe(35.0037)
    const cafe = server.db.cn_cafes.find((c) => c.provider === 'google')!
    expect(cafe.lng).toBe(135.7697)
    expect(new Date(String(cafe.coords_fetched_at)).getTime()).toBeGreaterThan(Date.now() - 60_000)
    expect(server.db.placeCalls).toContainEqual({ action: 'details', placeId: 'ChIJ-soiree' })
  })

  test('구글에서 없어진 장소는 좌표를 지워 지도에서 빼고(기록은 남김), 담아만 둔 매장은 지운다', async ({
    page,
  }) => {
    const db = emptyDb()
    const old = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString()
    const { drinkId } = seedRecord(db, {
      cafe: { ...KYOTO_CAFE, provider_place_id: 'ChIJ-closed', coords_fetched_at: old },
    })
    insertRow(db, 'cn_cafes', {
      ...KYOTO_CAFE,
      name: '사라진 위시',
      provider_place_id: 'ChIJ-gone',
      coords_fetched_at: old,
      is_wishlist: true,
    })
    // 방문 없이 원두만 산 매장도 남기고 좌표만 지움
    const shop = insertRow(db, 'cn_cafes', {
      ...KYOTO_CAFE,
      name: '사라진 원두 가게',
      provider_place_id: 'ChIJ-gone',
      coords_fetched_at: old,
      is_wishlist: true,
    })
    insertRow(db, 'cn_bean_purchases', { cafe_id: shop.id, name: '교토 블렌드' })
    const server = await loginAsFake(page, undefined, { db })
    await page.goto('/map?tab=jp')
    await expect.poll(() => server.db.cn_cafes.length).toBe(2)
    await expect.poll(() => server.db.cn_cafes[1].provider).toBe('manual')
    expect(server.db.cn_cafes[1]).toMatchObject({ name: '사라진 원두 가게', lat: null, lng: null })
    await expect.poll(() => server.db.cn_cafes[0].provider).toBe('manual')
    expect(server.db.cn_cafes[0]).toMatchObject({
      provider_place_id: null,
      coords_fetched_at: null,
      lat: null,
      lng: null,
    })
    // 지도에는 그리지 않음
    await expect(page.getByRole('button', { name: /喫茶ソワレ, 교토/ })).toHaveCount(0)
    // 기록은 남고, 지도에 표시하지 않는다고 알려 줌
    await page.goto(`/drinks/${drinkId}`)
    await expect(page.getByText('구글 지도에서 사라진 장소라 지도에 표시하지 않아요')).toBeVisible()
  })
})

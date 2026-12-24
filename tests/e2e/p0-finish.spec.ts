import AxeBuilder from '@axe-core/playwright'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

const COVER = {
  kind: 'drink',
  storage_path: 'u/v/a.webp',
  thumb_path: 'u/v/a_thumb800.webp',
  is_cover: true,
  sort_order: 0,
}

test.describe('P0 마무리', () => {
  test('지도 카드: 대표 사진, 방문 수, 최근 방문일, 모든 잔의 평균 점수 (PRD M-05)', async ({
    page,
  }) => {
    const db = emptyDb()
    const { cafeId } = seedRecord(db, { photos: [COVER] })
    const older = insertRow(db, 'cn_visits', { cafe_id: cafeId, visited_at: '2025-03-01' })
    insertRow(db, 'cn_drinks', {
      visit_id: older.id,
      name: '카페 라떼',
      drink_type: 'milk',
      overall: 5,
    })
    await loginAsFake(page, undefined, { db })
    await page.goto('/map?tab=kr')

    await page
      .locator('[data-fake-map]')
      .getByRole('button', { name: /^모노 로스터스, 서울 성수, 방문 2회, 평균 [\d.]+점$/ })
      .click()
    const card = page.getByRole('article', { name: '모노 로스터스' })
    await expect(card.getByText('서울 성수 · 방문 2회 · 최근 방문 2026.12.14')).toBeVisible()
    // (4.5 + 2.5) / 2
    await expect(card.getByRole('img', { name: '평균 점수 3.5점, 좋았어요' })).toBeVisible()
    await expect(card.locator('img[src*="a_thumb800.webp"]')).toBeVisible()
    await expect(card.getByText('최근: 에티오피아 구지')).toBeVisible()
    expect(
      await new AxeBuilder({ page })
        .include('article')
        .analyze()
        .then((r) => r.violations.map((v) => v.id)),
    ).toEqual([])
  })

  test('기록 카드: 대표 사진이 있는 기록만 작은 사진을 함께 보여 준다 (PRD L-01·P-03)', async ({
    page,
  }) => {
    const db = emptyDb()
    seedRecord(db, { photos: [COVER] })
    seedRecord(db, {
      cafe: { name: '사진 없는 카페', provider_place_id: '2002' },
      visit: { visited_at: '2026-12-10' },
      drink: { name: '아메리카노' },
    })
    await loginAsFake(page, undefined, { db })
    await page.goto('/records')

    const withPhoto = page.getByRole('link', { name: /모노 로스터스/ })
    await expect(withPhoto.locator('img[src*="a_thumb800.webp"]')).toBeVisible()
    // 사진은 꾸밈 그림이라 링크 이름은 글자만
    await expect(withPhoto.locator('img')).toHaveAttribute('alt', '')
    await expect(page.getByRole('link', { name: /사진 없는 카페/ }).locator('img')).toHaveCount(0)
  })

  test('일본 매장도 구글 지도 가운데 핀으로 직접 지정하고, 이름·별칭·동네는 직접 적는다 (PRD M-03)', async ({
    page,
  }) => {
    const server = await loginAsFake(page)
    await page.goto('/new')
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    const picker = page.getByRole('dialog', { name: '매장 찾기' })
    await picker.getByRole('radio', { name: /일본/ }).check()
    await picker.getByRole('button', { name: '지도에서 직접 위치 지정' }).click()

    const pin = page.getByRole('dialog', { name: '지도에서 위치 지정' })
    await expect(pin.locator('[data-fake-gmap]')).toBeVisible()
    // 구글 주소는 쓰지 않으므로 주소 줄이 없고, 이름·별칭·동네 칸이 있음
    await expect(pin.getByText('주소를 찾는 중', { exact: false })).toHaveCount(0)
    await expect(pin.getByRole('textbox', { name: '한국어 별칭 (선택)' })).toBeVisible()
    expect(
      await new AxeBuilder({ page })
        .include('dialog[open]')
        .analyze()
        .then((r) => r.violations.map((v) => v.id)),
    ).toEqual([])

    await pin.getByRole('button', { name: '이 위치로 정하기' }).click()
    await expect(pin.getByRole('alert')).toHaveText('매장 이름을 적어 주세요.')
    await pin.getByRole('textbox', { name: '매장 이름' }).fill('コーヒー小屋')
    await pin.getByRole('textbox', { name: '한국어 별칭 (선택)' }).fill('커피 오두막')
    await pin.getByRole('textbox', { name: '동네 (선택)' }).fill('기온')
    await pin.getByRole('button', { name: '이 위치로 정하기' }).click()

    await expect(dialog.getByText('커피 오두막 · 기온 · 일본 · 직접 지정')).toBeVisible()
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('네루 드립')
    await dialog.getByRole('button', { name: /^4점 주기/ }).click()
    await dialog.getByRole('button', { name: /저장/ }).click()
    await expect(page.getByRole('dialog')).toBeHidden()

    expect(server.db.cn_cafes).toHaveLength(1)
    const cafe = server.db.cn_cafes[0]
    // 지도 가운데(처음 보여 주는 도쿄역)의 좌표, 장소 ID·주소 없이 직접 지정한 매장
    expect(cafe).toMatchObject({
      name: 'コーヒー小屋',
      name_alias: '커피 오두막',
      country: 'JP',
      district: '기온',
      provider: 'manual',
      lat: 35.6812,
      lng: 139.7671,
    })
    expect(cafe.provider_place_id ?? null).toBeNull()
    expect(cafe.address ?? null).toBeNull()
    expect(server.db.placeCalls.some((c) => c.action === 'reverse')).toBe(false)

    // 일본 탭의 구글 지도에 핀이 그려짐
    await page.goto('/map?tab=jp')
    await expect(
      page
        .locator('[data-fake-gmap]')
        .getByRole('button', { name: '커피 오두막, コーヒー小屋, 기온, 방문 1회' }),
    ).toBeVisible()
  })
})

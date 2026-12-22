import AxeBuilder from '@axe-core/playwright'
import { seedRecord } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

test.describe('M3 일본 매장 찾기 (구글)', () => {
  test('일본을 골라 찾고, 이름을 확인·별칭을 적어 저장하면 주소 없이 장소 ID와 좌표 시각이 저장된다', async ({
    page,
  }) => {
    const server = await loginAsFake(page)
    await page.goto('/new')
    const dialog = page.getByRole('dialog', { name: '빠른 기록' })
    await dialog.getByRole('button', { name: '매장 찾기' }).click()
    const picker = page.getByRole('dialog', { name: '매장 찾기' })

    // 기본 국가가 한국이면 한국이 먼저 골라져 있음
    await expect(picker.getByRole('radio', { name: /한국/ })).toBeChecked()
    await picker.getByRole('radio', { name: /일본/ }).check()
    await expect(
      picker.getByText('일본 매장을 구글 지도에서 찾아요.', { exact: false }),
    ).toBeVisible()
    // 일본도 지도에서 직접 위치를 지정할 수 있음 (PRD M-03)
    await expect(picker.getByRole('button', { name: '지도에서 직접 위치 지정' })).toBeVisible()

    await picker.getByRole('searchbox', { name: '매장 이름이나 동네' }).fill('喫茶')
    await expect(picker.getByText('Google Maps')).toBeVisible()
    expect(server.db.placeCalls.at(-1)).toMatchObject({
      action: 'search',
      country: 'JP',
      query: '喫茶',
    })
    await picker.getByRole('button', { name: /喫茶ソワレ/ }).click()

    // 확인 단계: 이름은 고칠 수 있고, 한국어 별칭을 적음
    const confirm = page.getByRole('dialog', { name: '매장 확인' })
    await expect(confirm.getByRole('textbox', { name: '매장 이름' })).toHaveValue('喫茶ソワレ')
    // 누른 결과가 사라지므로 초점은 매장 이름 칸으로, 동네는 미리 채워 둠
    await expect(confirm.getByRole('textbox', { name: '매장 이름' })).toBeFocused()
    await expect(confirm.getByRole('textbox', { name: '동네 (선택)' })).toHaveValue('真町')
    expect(
      await new AxeBuilder({ page })
        .include('dialog[open]')
        .analyze()
        .then((r) => r.violations),
    ).toEqual([])
    await confirm.getByRole('textbox', { name: '매장 이름' }).fill('')
    await confirm.getByRole('button', { name: '이 매장으로 정하기' }).click()
    await expect(confirm.getByRole('alert')).toHaveText('매장 이름을 적어 주세요.')
    await confirm.getByRole('textbox', { name: '매장 이름' }).fill('喫茶ソワレ')
    await confirm.getByRole('textbox', { name: '한국어 별칭 (선택)' }).fill('소와레')
    await confirm.getByRole('textbox', { name: '동네 (선택)' }).fill('四条河原町')
    await confirm.getByRole('button', { name: '이 매장으로 정하기' }).click()

    await expect(dialog.getByText('소와레 · 日本、〒600-8001', { exact: false })).toBeVisible()
    await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill('젤리 소다')
    await dialog.getByRole('button', { name: /^4점 주기/ }).click()
    await dialog.getByRole('button', { name: /저장/ }).click()
    await expect(page.getByRole('dialog')).toBeHidden()

    expect(server.db.cn_cafes).toHaveLength(1)
    const cafe = server.db.cn_cafes[0]
    expect(cafe).toMatchObject({
      name: '喫茶ソワレ',
      name_alias: '소와레',
      country: 'JP',
      provider: 'google',
      provider_place_id: 'ChIJ-soiree',
      city: '교토',
      district: '四条河原町',
      city_en: 'KYOTO',
    })
    // 구글 약관: 주소는 저장하지 않고, 좌표는 받은 시각과 함께
    expect(cafe.address ?? null).toBeNull()
    expect(cafe.road_address ?? null).toBeNull()
    expect(typeof cafe.coords_fetched_at).toBe('string')

    // 한 잔 상세: 주소는 볼 때 조회, 구글 지도에서 열기
    const drink = server.db.cn_drinks[0]
    await page.goto(`/drinks/${drink.id}`)
    await expect(page.getByText('(소와레)')).toBeVisible()
    await expect(page.getByText('日本、〒600-8001 京都府京都市下京区真町95')).toBeVisible()
    expect(server.db.placeCalls.at(-1)).toEqual({ action: 'details', placeId: 'ChIJ-soiree' })
    const link = page.getByRole('link', { name: '구글 지도에서 열기' })
    await expect(link).toHaveAttribute('href', /query_place_id=ChIJ-soiree/)
    await expect(page.getByText('Google Maps')).toBeVisible()
    await expect(page.getByRole('link', { name: '카카오맵에서 열기' })).toHaveCount(0)
  })

  test('저장해 둔 구글 장소를 다시 고르면 확인 없이 그 매장을 쓰고, 내가 고친 이름·별칭은 그대로다', async ({
    page,
  }) => {
    const server = await loginAsFake(page, {
      theme: 'kissaten',
      beginner_mode: true,
      default_country: 'JP',
    })
    for (const [i, name] of ['젤리 소다', '블렌드'].entries()) {
      await page.goto('/new')
      const dialog = page.getByRole('dialog', { name: '빠른 기록' })
      await dialog.getByRole('button', { name: '매장 찾기' }).click()
      const picker = page.getByRole('dialog', { name: '매장 찾기' })
      // 기본 국가가 일본이면 일본이 먼저 골라져 있음
      await expect(picker.getByRole('radio', { name: /일본/ })).toBeChecked()
      await picker.getByRole('searchbox', { name: '매장 이름이나 동네' }).fill('ソワレ')
      // 검색 결과(저장한 매장 목록이 아니라)에서 고름
      await picker
        .getByRole('region', { name: '검색 결과' })
        .getByRole('button', { name: /喫茶ソワレ/ })
        .click()
      if (i === 0) {
        const confirm = page.getByRole('dialog', { name: '매장 확인' })
        await confirm.getByRole('textbox', { name: '매장 이름' }).fill('喫茶 ソワレ 本店')
        await confirm.getByRole('textbox', { name: '한국어 별칭 (선택)' }).fill('소와레')
        await confirm.getByRole('button', { name: '이 매장으로 정하기' }).click()
      } else {
        // 두 번째에는 확인 화면 없이 저장한 매장이 골라짐
        await expect(picker).toBeHidden()
        await expect(dialog.getByText('소와레 · 저장한 매장')).toBeVisible()
      }
      await dialog.getByRole('textbox', { name: '무엇을 마셨나요?' }).fill(name)
      await dialog.getByRole('button', { name: /^4점 주기/ }).click()
      await dialog.getByRole('button', { name: /저장|스탬프/ }).click()
      await expect(page.getByRole('dialog')).toBeHidden()
    }
    expect(server.db.cn_cafes).toHaveLength(1)
    expect(server.db.cn_visits).toHaveLength(2)
    expect(server.db.cn_cafes[0]).toMatchObject({ name: '喫茶 ソワレ 本店', name_alias: '소와레' })
  })

  test('구글에서 장소를 찾지 못하면 주소 없이 보여 준다', async ({ page }) => {
    const server = await loginAsFake(page)
    const { drinkId } = seedRecord(server.db, {
      cafe: {
        name: '閉店した喫茶',
        country: 'JP',
        city: '교토',
        city_en: 'KYOTO',
        district: null,
        address: null,
        road_address: null,
        building_name: null,
        provider: 'google',
        provider_place_id: 'ChIJ-gone',
        coords_fetched_at: '2026-12-20T00:00:00Z',
        lat: 35,
        lng: 135.7,
      },
    })
    await page.goto(`/drinks/${drinkId}`)
    await expect(page.getByRole('heading', { name: /에티오피아 구지/ })).toBeVisible()
    await expect(page.getByRole('link', { name: '구글 지도에서 열기' })).toBeVisible()
    await expect.poll(() => server.db.placeCalls.length).toBeGreaterThan(0)
    await expect(page.getByText('주소', { exact: true })).toHaveCount(0)
  })
})

import AxeBuilder from '@axe-core/playwright'
import { todayISO } from '../../src/lib/dates'
import { emptyDb, insertRow, seedRecord, type FakeDb } from './fakeDb'
import { expect, loginAsFake, test } from './fixtures'

/** 한국 한 잔(원두·향미 있음), 일본 한 잔 */
function twoRecords(): { db: FakeDb; mono: ReturnType<typeof seedRecord> } {
  const db = emptyDb()
  const bean = insertRow(db, 'cn_beans', {
    name: '구지 함벨라',
    roaster: '프릳츠',
    process: 'washed',
    origin_country: '에티오피아',
  })
  const mono = seedRecord(db, {
    // 앱처럼 기기 시간대의 오늘 (UTC 날짜를 쓰면 한국 시간 매달 1일 새벽에 지난달이 됨)
    visit: { visited_at: todayISO(), is_detailed: true },
    drink: { bean_id: bean.id, flavor_tags: ['꽃 · 자스민', '시트러스 · 레몬'], overall: 9 },
  })
  seedRecord(db, {
    cafe: {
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
    },
    visit: { visited_at: '2024-01-15' },
    drink: { name: '젤리 소다', drink_type: 'signature', brew_method: null, overall: 7 },
  })
  return { db, mono }
}

test.describe('M4 전체 기록, 매장 상세, 요약', () => {
  test('검색과 필터를 걸고 새로 고쳐도 같은 결과가 보인다', async ({ page }) => {
    const { db } = twoRecords()
    await loginAsFake(page, undefined, { db })
    await page.goto('/')
    await page.getByRole('link', { name: '전체 보기' }).click()
    await expect(page).toHaveURL(/\/records$/)
    await expect(page.getByRole('status').filter({ hasText: '잔' })).toHaveText('모두 2잔')
    // 최신순, 달마다 묶음
    await expect(page.getByRole('heading', { level: 2 }).last()).toHaveText(/2024년 1월/)

    await page.getByRole('searchbox', { name: /기록 검색/ }).fill('ソワレ')
    await expect(page.getByRole('status').filter({ hasText: '찾았어요' })).toHaveText(
      '2잔 중 1잔을 찾았어요',
    )
    await page.getByRole('searchbox', { name: /기록 검색/ }).fill('')

    await page.getByRole('button', { name: '필터' }).click()
    await page.getByRole('combobox', { name: '가공 방식' }).selectOption({ label: '워시드' })
    await page.getByRole('combobox', { name: '향미' }).selectOption('꽃')
    await page.getByRole('combobox', { name: '점수' }).selectOption({ label: '4.5점 이상' })
    await expect(page).toHaveURL(/process=washed/)
    await expect(page.getByText('2잔 중 1잔을 찾았어요')).toBeVisible()
    await expect(page.getByRole('link', { name: /모노 로스터스/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /喫茶ソワレ/ })).toHaveCount(0)
    expect(
      await new AxeBuilder({ page }).analyze().then((r) => r.violations.map((v) => v.id)),
    ).toEqual([])

    await page.reload()
    await expect(page.getByRole('button', { name: '필터 (3)' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expect(page.getByRole('combobox', { name: '가공 방식' })).toHaveValue('washed')
    await expect(page.getByText('2잔 중 1잔을 찾았어요')).toBeVisible()

    await page.getByRole('button', { name: '모두 지우기' }).click()
    await expect(page.getByText('모두 2잔')).toBeVisible()
  })

  test('매장 상세: 방문 기록·평균 점수·지도, 메모와 특징 태그를 고친다', async ({ page }) => {
    const { db, mono } = twoRecords()
    await loginAsFake(page, undefined, { db })
    await page.goto(`/drinks/${mono.drinkId}`)
    await page.getByRole('link', { name: '모노 로스터스' }).click()
    await expect(page).toHaveURL(`/cafes/${mono.cafeId}`)
    await expect(page.getByRole('heading', { level: 1, name: '모노 로스터스' })).toBeVisible()
    await expect(
      page.locator('main header').getByText('서울 성동구 연무장길 1 모노빌딩'),
    ).toBeVisible()
    const stats = page.getByRole('definition')
    await expect(stats.filter({ hasText: '1회' })).toBeVisible()
    await expect(stats.filter({ hasText: '4.5' })).toBeVisible()
    await expect(
      page.locator('[data-fake-map]').getByRole('button', { name: /모노 로스터스/ }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: '카카오맵에서 열기' })).toHaveAttribute(
      'href',
      'https://place.map.kakao.com/1001',
    )
    expect(
      await new AxeBuilder({ page }).analyze().then((r) => r.violations.map((v) => v.id)),
    ).toEqual([])

    await page.getByRole('button', { name: '노트북 가능' }).click()
    await page.getByRole('textbox', { name: '매장 메모' }).fill('2층 창가가 조용해요')
    await page.getByRole('button', { name: '메모와 특징 저장' }).click()
    await expect(page.getByText('저장했어요.')).toBeVisible()
    expect(db.cn_cafes.find((c) => c.id === mono.cafeId)).toMatchObject({
      tags: ['노트북 가능'],
      memo: '2층 창가가 조용해요',
    })
  })

  test('데스크톱 홈 요약 4칸과 내 취향 순위', async ({ page }, info) => {
    const { db } = twoRecords()
    await loginAsFake(page, undefined, { db })
    if (info.project.name === 'desktop') {
      await page.goto('/')
      const summary = page.getByRole('region', { name: '기록 요약' })
      await expect(summary.getByText('이번 달 방문')).toBeVisible()
      await expect(summary.getByText('1번', { exact: true })).toBeVisible()
      await expect(summary.getByText('2잔', { exact: true })).toBeVisible()
      await expect(summary.getByText('한국 1 · 일본 1')).toBeVisible()
    }
    await page.goto('/taste')
    const flavors = page.getByRole('region', { name: '자주 고른 향미' })
    await expect(flavors.getByRole('listitem').first()).toContainText('꽃')
    const processes = page.getByRole('region', { name: '자주 마신 가공 방식' })
    await expect(processes.getByRole('listitem')).toHaveText([/워시드.*1잔 · 평균 4\.5/])
    expect(
      await new AxeBuilder({ page }).analyze().then((r) => r.violations.map((v) => v.id)),
    ).toEqual([])

    await page.goto('/settings')
    await expect(page.getByText('커피 노트 0.4.0')).toBeVisible()
  })
})

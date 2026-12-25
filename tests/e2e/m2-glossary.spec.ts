import AxeBuilder from '@axe-core/playwright'
import { emptyDb, seedRecord } from './fakeDb'
import { expect, loginAsFake, recentList, setStoredTheme, test } from './fixtures'

const THEMES = ['roastery', 'lab', 'kissaten'] as const

test.describe('M2 용어 사전', () => {
  test('분류 탭에 개수가 있고, 한·영·일 어느 말로도 같은 용어를 찾는다', async ({ page }) => {
    await loginAsFake(page)
    await page.goto('/glossary')
    await expect(page.getByRole('heading', { name: '용어 사전', level: 1 })).toBeVisible()
    const tabs = page.getByRole('tablist', { name: '분류' })
    await expect(tabs.getByRole('tab', { name: '전체 52' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(tabs.getByRole('tab', { name: '맛 평가 12' })).toBeVisible()
    await expect(tabs.getByRole('tab', { name: '매장 · 일본 4' })).toBeVisible()

    const search = page.getByRole('searchbox', { name: /용어 검색/ })
    const list = page.getByRole('tabpanel')
    for (const q of ['body', 'ボディ', '바디']) {
      await search.fill(q)
      await expect(list.getByRole('link', { name: /^바디/ })).toBeVisible()
    }
    await search.fill('ネルドリップ')
    await expect(list.getByRole('link')).toHaveCount(1)
    await expect(page.getByText('1개', { exact: true })).toBeVisible()

    await search.fill('없는말')
    await expect(list.getByText(/맞는 용어가 없어요/)).toBeVisible()

    // 탭은 방향키로 옮겨 다닌다
    await search.fill('')
    await tabs.getByRole('tab', { name: '전체 52' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(tabs.getByRole('tab', { name: '맛 평가 12' })).toBeFocused()
    await expect(tabs.getByRole('tab', { name: '맛 평가 12' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(list.getByRole('link')).toHaveCount(12)
  })

  test('용어를 누르면 상세(단계 기준·헷갈리기 쉬운 점·관련 용어)를 보여 주고, 관련 용어로 옮겨 간다', async ({
    page,
  }) => {
    await loginAsFake(page)
    await page.goto('/glossary')
    await page.getByRole('link', { name: /^바디/ }).click()
    await expect(page).toHaveURL(/\/glossary\/body$/)
    const detail = page.getByRole('article', { name: '바디' })
    await expect(detail).toBeVisible()
    await expect(detail.getByRole('img', { name: '바디 2단계, 진한 차' })).toBeVisible()
    await expect(detail.getByText('가볍다고 나쁜 커피는 아니에요', { exact: false })).toBeVisible()
    await expect(detail.getByText('軽めのコーヒーはありますか？')).toBeVisible()
    await detail.getByRole('link', { name: '넬드립' }).click()
    await expect(page).toHaveURL(/\/glossary\/flannel_drip$/)
    await expect(page.getByRole('article', { name: '넬드립' })).toBeVisible()
  })

  test('C 테마에서는 "커피 회화집"으로 보인다', async ({ page }) => {
    await setStoredTheme(page, 'kissaten')
    await loginAsFake(page, { theme: 'kissaten', beginner_mode: true, default_country: 'KR' })
    await page.goto('/glossary')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('커피 회화집')
  })

  for (const theme of THEMES) {
    test(`용어 사전 접근성 (${theme})`, async ({ page }, info) => {
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' })
      await page.goto('/glossary/body')
      await expect(page.getByRole('article', { name: '바디' })).toBeVisible()
      await page.screenshot({ path: info.outputPath(`glossary-${theme}.png`), fullPage: true })
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    })
  }
})

test.describe('M2 한 잔 상세 2차', () => {
  function detailedDb() {
    const db = emptyDb()
    db.cn_beans.push({
      id: '00000000-0000-4000-8000-0000000b0001',
      name: '구지 함벨라',
      roaster: '모노',
      origin_country: '에티오피아',
      origin_region: '구지',
      varieties: ['74158'],
      process: 'washed',
      roast_level: 'light',
      roaster_notes: ['자스민', '레몬'],
      is_blend: false,
    })
    const rec = seedRecord(db, {
      visit: { is_detailed: true, rating_mood: 9, revisit: 'yes' },
      cafe: { tags: ['조용함'] },
      drink: {
        bean_id: '00000000-0000-4000-8000-0000000b0001',
        intensity: { body: 2, acidity: 4 },
        qualities: ['body.silky'],
        flavor_tags: ['꽃 · 자스민'],
        reorder: 'yes',
        price: 7000,
        currency: 'KRW',
      },
    })
    return { db, rec }
  }

  test('강도·원두·향미·매장 평가를 보여 주고, 용어(점선 밑줄)와 ⓘ로 도움말을 연다', async ({
    page,
  }) => {
    const { db, rec } = detailedDb()
    await loginAsFake(page, undefined, { db })
    await page.goto(`/drinks/${rec.drinkId}`)
    await expect(page.getByText('빠른 기록만 있어요')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: /강도 평가/ })).toBeVisible()
    await expect(page.getByRole('img', { name: '바디 2단계, 진한 차' })).toBeVisible()
    await expect(page.getByRole('img', { name: '산미 4단계, 밝고 생기 있음' })).toBeVisible()
    await expect(page.getByText('에티오피아 · 구지')).toBeVisible()
    await expect(page.getByRole('list', { name: '향미' })).toContainText('꽃 · 자스민')
    await expect(page.getByRole('list', { name: '질 체크' })).toContainText('실키함')
    await expect(page.getByText('7,000원')).toBeVisible()
    await expect(page.getByText('4.5 / 5')).toBeVisible()
    await expect(page.getByRole('list', { name: '매장 특징' })).toContainText('조용함')

    await page.getByRole('button', { name: '워시드' }).click()
    await expect(page.getByRole('dialog', { name: '워시드 도움말' })).toBeVisible()
    await page.getByRole('button', { name: '도움말 닫기' }).click()

    await page.getByRole('button', { name: '바디 도움말 열기' }).click()
    const sheet = page.getByRole('dialog', { name: '바디 도움말' })
    await expect(sheet.locator('[aria-current="true"]')).toContainText('진한 차')
  })

  test('데스크톱 홈: 카드를 누르면 아래 한 잔 상세 패널이 바뀐다 (L-06)', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'desktop', '데스크톱 화면에만 있는 패널')
    const { db } = detailedDb()
    seedRecord(db, {
      cafe: { name: '영도 브루바', provider_place_id: '1002' },
      visit: { visited_at: '2026-12-10' },
      drink: { name: '플랫화이트', drink_type: 'milk', brew_method: null },
    })
    await loginAsFake(page, undefined, { db })
    await page.goto('/')
    const panel = page.getByRole('region', { name: /에티오피아 구지/ })
    await expect(panel).toBeVisible()
    await expect(panel.getByRole('img', { name: '바디 2단계, 진한 차' })).toBeVisible()
    const cards = recentList(page)
    const first = cards.getByRole('button', { name: /모노 로스터스/ })
    await expect(first).toHaveAttribute('aria-pressed', 'true')

    await cards.getByRole('button', { name: /영도 브루바/ }).click()
    await expect(cards.getByRole('button', { name: /영도 브루바/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const second = page.getByRole('region', { name: /플랫화이트/ })
    await expect(second).toContainText('자세한 기록을 마치지 않았어요')
    await second.getByRole('link', { name: '자세히 쓰기' }).click()
    await expect(page).toHaveURL(/\/visits\/[\w-]+\/edit/)
  })
})

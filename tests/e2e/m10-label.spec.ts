import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { emptyDb, insertRow, seedRecord } from './fakeDb'
import { expect, FAKE_USER, loginAsFake, setStoredTheme, test } from './fixtures'

const LABEL = {
  name: '에티오피아 예가체프 코체레',
  roaster: '모노 로스터스',
  origin_country: '에티오피아',
  origin_region: null,
  is_blend: false,
  varieties: ['74110'],
  process: 'washed',
  roast_level: 'light',
  cup_notes: ['자스민', '레몬'],
}
const answer = (label: unknown) => ({
  json: {
    choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(label) } }],
    usage: { cost: 0.0012 },
  },
})

/** 2×2 갈색 PNG (열 수 있는 온전한 사진) */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEUlEQVR4nGOospKrspJjgFAAGHYDSQByEHIAAAAASUVORK5CYII=',
  'base64',
)

const withKey = (page: Page) =>
  page.addInitScript(
    (id) => sessionStorage.setItem(`cn-openrouter-key:${id}`, 'sk-or-v1-test'),
    FAKE_USER.id,
  )

interface AskBody {
  tools?: unknown
  messages: { content: { type: string; text?: string; image_url?: { url: string } }[] }[]
}

/** OpenRouter 대역 (실제로 묻지 않음) */
async function fakeAi(page: Page, reply: { status?: number; json: unknown }) {
  const calls: AskBody[] = []
  await page.route('https://openrouter.ai/api/**', (route) => {
    calls.push(route.request().postDataJSON() as AskBody)
    return route.fulfill(reply)
  })
  return calls
}

async function labelFile(page: Page) {
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 60
    c.height = 40
    c.getContext('2d')!.fillRect(10, 10, 20, 12)
    return c.toDataURL('image/png').split(',')[1]
  })
  return { name: 'label.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}

const openBean = (page: Page) => page.locator('summary', { hasText: '원두 정보' }).click()

async function choosePhoto(page: Page) {
  const file = await labelFile(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '라벨 사진으로 채우기' }).click()
  await (await chooser).setFiles(file)
}

test.describe('M10 AI 라벨 인식 (P-06)', () => {
  test('라벨 사진으로 빈칸만 채우고, 확인한 뒤 저장한다', async ({ page }) => {
    await withKey(page)
    const db = emptyDb()
    const rec = seedRecord(db, {})
    const server = await loginAsFake(page, undefined, { db })
    const calls = await fakeAi(page, answer(LABEL))
    await page.goto(`/visits/${rec.visitId}/edit`)
    await openBean(page)
    await page.getByRole('textbox', { name: '로스터리' }).fill('내가 적은 로스터리')
    await choosePhoto(page)

    await expect(
      page.getByText('칸을 채웠어요. 사진과 맞는지 확인해 주세요.', { exact: false }),
    ).toHaveText(
      '원두 이름, 산지 국가, 싱글 오리진 · 블렌드, 품종, 가공 방식, 로스팅 정도, 로스터 컵 노트 칸을 채웠어요. 사진과 맞는지 확인해 주세요. 이미 적은 칸(로스터리)은 사진과 달라도 그대로 두었어요. 쓴 비용은 약 $0.0012예요.',
    )
    await expect(page.getByRole('textbox', { name: '원두 이름' })).toHaveValue(LABEL.name)
    await expect(page.getByRole('textbox', { name: '로스터리' })).toHaveValue('내가 적은 로스터리')
    await expect(page.getByRole('button', { name: '워시드' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByRole('list', { name: '로스터 컵 노트' })).toContainText('자스민')

    // 사진은 JPEG로 다시 그려(위치 정보가 사라짐) 보내고, 웹 검색은 쓰지 않습니다
    expect(calls).toHaveLength(1)
    expect(calls[0].tools).toBeUndefined()
    expect(calls[0].messages[0].content[1].image_url!.url).toMatch(/^data:image\/jpeg;base64,/)

    await page.getByRole('button', { name: '자세한 기록 저장' }).click()
    await expect(page).toHaveURL(`/drinks/${rec.drinkId}`)
    expect(server.db.cn_beans[0]).toMatchObject({
      name: LABEL.name,
      roaster: '내가 적은 로스터리',
      process: 'washed',
      roaster_notes: ['자스민', '레몬'],
    })
    // 라벨 사진은 기록에 넣지 않습니다
    expect(server.db.uploads).toHaveLength(0)
  })

  test('이 방문에 올린 원두 카드 사진으로도 채운다', async ({ page }) => {
    await withKey(page)
    const db = emptyDb()
    const rec = seedRecord(db, {
      photos: [
        {
          kind: 'bean',
          storage_path: 'u/v/a.webp',
          thumb_path: 'u/v/a_thumb800.webp',
          is_cover: true,
        },
      ],
    })
    await loginAsFake(page, undefined, { db })
    await page.route('**/storage/v1/object/cn-photos/**', (route) =>
      route.fulfill({ contentType: 'image/png', body: PHOTO }),
    )
    const calls = await fakeAi(page, answer(LABEL))
    await page.goto(`/visits/${rec.visitId}/edit`)
    await openBean(page)
    await page.getByRole('button', { name: '올린 원두 카드 사진으로 채우기' }).click()
    await expect(page.getByRole('textbox', { name: '원두 이름' })).toHaveValue(LABEL.name)
    expect(calls).toHaveLength(1)
  })

  test('컵 노트를 가리고 고르는 중이면 채운 컵 노트도 가린다', async ({ page }) => {
    await withKey(page)
    const db = emptyDb()
    const bean = insertRow(db, 'cn_beans', { name: '구지' })
    const blind = seedRecord(db, { drink: { bean_id: bean.id } })
    await loginAsFake(page, undefined, { db })
    await fakeAi(page, answer(LABEL))
    await page.goto(`/visits/${blind.visitId}/edit`)
    await page.getByRole('button', { name: '컵 노트 가리고 먼저 고르기' }).click()
    await choosePhoto(page)
    await expect(page.getByText('로스터 컵 노트 칸을 채웠어요.', { exact: false })).toBeVisible()
    await expect(page.getByRole('list', { name: '로스터 컵 노트' })).toHaveCount(0)
  })

  test('사진을 못 읽는 모델이면 알리고, 읽는 중에는 그만둘 수 있다', async ({ page }) => {
    await withKey(page)
    const db = emptyDb()
    const rec = seedRecord(db, {})
    await loginAsFake(page, undefined, { db })
    await fakeAi(page, { status: 404, json: { error: { code: 404 } } })
    await page.goto(`/visits/${rec.visitId}/edit`)
    await openBean(page)
    await choosePhoto(page)
    await expect(page.getByRole('alert')).toContainText('사진을 읽지 못하는 모델이에요')

    await page.route('https://openrouter.ai/api/**', () => new Promise<void>(() => {}))
    await choosePhoto(page)
    await expect(page.getByText('사진에서 원두 정보를 읽는 중이에요…')).toBeVisible()
    await page.getByRole('button', { name: '그만두기' }).click()
    await expect(page.getByRole('button', { name: '라벨 사진으로 채우기' })).toBeFocused()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByRole('textbox', { name: '원두 이름' })).toHaveValue('')
  })

  test('읽는 동안 직접 적은 칸은 지워지지 않는다', async ({ page }) => {
    await withKey(page)
    const db = emptyDb()
    const rec = seedRecord(db, {})
    await loginAsFake(page, undefined, { db })
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route('https://openrouter.ai/api/**', async (route) => {
      await held
      await route.fulfill(answer(LABEL))
    })
    await page.goto(`/visits/${rec.visitId}/edit`)
    await openBean(page)
    await choosePhoto(page)
    await expect(page.getByText('사진에서 원두 정보를 읽는 중이에요…')).toBeVisible()
    await page.getByRole('textbox', { name: '로스터리' }).fill('읽는 동안 적은 곳')
    await page.getByRole('textbox', { name: '지역 · 농장' }).fill('구지')
    release()
    await expect(page.getByRole('textbox', { name: '원두 이름' })).toHaveValue(LABEL.name)
    await expect(page.getByRole('textbox', { name: '로스터리' })).toHaveValue('읽는 동안 적은 곳')
    await expect(page.getByRole('textbox', { name: '지역 · 농장' })).toHaveValue('구지')
  })

  test('키가 있어도 원두를 빼면 원두 이름 칸으로 초점이 간다', async ({ page }) => {
    await withKey(page)
    const db = emptyDb()
    const bean = insertRow(db, 'cn_beans', { name: '구지' })
    const rec = seedRecord(db, { drink: { bean_id: bean.id } })
    await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit`)
    await page.getByRole('button', { name: '원두 빼기' }).click()
    await expect(page.getByRole('textbox', { name: '원두 이름' })).toBeFocused()
  })

  test('키가 없으면 설정으로 안내한다', async ({ page }) => {
    const db = emptyDb()
    const rec = seedRecord(db, {})
    await loginAsFake(page, undefined, { db })
    await page.goto(`/visits/${rec.visitId}/edit`)
    await openBean(page)
    await expect(page.getByRole('button', { name: '라벨 사진으로 채우기' })).toHaveCount(0)
    await page.getByText('OpenRouter API 키를 넣으면', { exact: false }).getByRole('link').click()
    await expect(page.getByRole('region', { name: 'AI 기능' })).toBeVisible()
  })

  for (const theme of ['roastery', 'lab', 'kissaten'])
    test(`채운 화면: 가로 스크롤 없음, 접근성 위반 없음 (${theme})`, async ({ page }) => {
      await setStoredTheme(page, theme)
      await withKey(page)
      const db = emptyDb()
      const rec = seedRecord(db, {})
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'KR' }, { db })
      await fakeAi(page, answer(LABEL))
      await page.goto(`/visits/${rec.visitId}/edit`)
      await openBean(page)
      await choosePhoto(page)
      await expect(page.getByRole('textbox', { name: '원두 이름' })).toHaveValue(LABEL.name)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
    })
})

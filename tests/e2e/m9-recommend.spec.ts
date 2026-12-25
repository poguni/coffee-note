import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, FAKE_USER, loginAsFake, setStoredTheme, test } from './fixtures'

const ANSWER = JSON.stringify({
  format: 'coffee-note-cafes',
  country: 'JP',
  city: '교토',
  cafes: [
    {
      name: '喫茶ソワレ',
      name_ko: '소와레',
      area: '기온',
      reason: '푸른 조명 아래에서 젤리 소다를 마실 수 있는 오래된 킷사텐이에요.',
      menu: '젤리 소다',
      url: 'https://example.com/soiree',
      query: '喫茶ソワレ',
    },
    { name: '없는 카페', reason: '지어낸 곳', url: 'javascript:alert(1)' },
  ],
})

const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)

/** OpenRouter 대역: 받은 요청을 모으고 정해 둔 답을 돌려줍니다 (실제로 묻지 않음) */
async function fakeAi(page: Page, answers: { status?: number; json: unknown }[]) {
  const calls: { auth: string; body: Record<string, unknown> }[] = []
  await page.route('https://openrouter.ai/api/**', (route) => {
    const req = route.request()
    calls.push({ auth: req.headers()['authorization'], body: req.postDataJSON() })
    return route.fulfill(answers[Math.min(calls.length, answers.length) - 1])
  })
  return calls
}

test.describe('M9 카페 추천', () => {
  test('키 없이: 프롬프트를 만들고 받은 답을 넣어, 지도에서 찾은 실제 매장을 담는다', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const server = await loginAsFake(page)
    await page.goto('/wishlist')
    await page.getByRole('link', { name: '카페 추천받기' }).click()

    // 도시는 꼭 적어야 함
    await page.getByRole('button', { name: '프롬프트로 직접 물어보기' }).click()
    await expect(page.getByRole('alert')).toHaveText('도시를 적어 주세요.')
    await page.getByRole('radio', { name: '일본' }).check()
    await page.getByRole('textbox', { name: '도시' }).fill('교토')
    await page.getByRole('button', { name: '핸드드립' }).click()
    await page.getByRole('button', { name: '프롬프트로 직접 물어보기' }).click()

    await page.getByRole('button', { name: '프롬프트 복사' }).click()
    await expect(page.getByText('프롬프트를 복사했어요.')).toBeVisible()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toContain('일본 교토')
    expect(copied).toContain('핸드드립')

    // 조건을 바꾸면 프롬프트가 달라지므로 복사했다는 문장이 사라짐
    await page.getByRole('button', { name: '디저트' }).click()
    await expect(page.getByText('프롬프트를 복사했어요.')).toHaveCount(0)

    // 잘못된 답은 까닭을 알려 줌
    const box = page.getByRole('textbox', { name: '2. 받은 답을 통째로 붙여 넣으세요' })
    await box.fill('추천할 곳을 찾지 못했습니다')
    await page.getByRole('button', { name: '추천 목록 보기' }).click()
    await expect(page.getByRole('alert')).toContainText('찾지 못했어요')

    // JSON 파일로도 넣을 수 있음
    await page.getByLabel('JSON 파일 고르기').setInputFiles({
      name: 'cafes.json',
      mimeType: 'application/json',
      buffer: Buffer.from(ANSWER),
    })
    await expect(page.getByRole('heading', { name: '일본 교토 추천 2곳' })).toBeFocused()
    await expect(page.getByRole('link', { name: '출처: example.com' })).toHaveCount(1)
    expect(await axe(page)).toEqual([])

    await page.getByRole('button', { name: '喫茶ソワレ 지도에서 찾아 담기' }).click()
    const picker = page.getByRole('dialog', { name: '가 보고 싶은 카페 찾기' })
    await expect(picker.getByRole('radio', { name: /일본/ })).toBeChecked()
    await picker.getByRole('button', { name: /喫茶ソワレ/ }).click()
    const confirm = page.getByRole('dialog', { name: '매장 확인' })
    await expect(confirm.getByRole('textbox', { name: '한국어 별칭 (선택)' })).toHaveValue('소와레')
    await confirm.getByRole('button', { name: '이 매장 담기' }).click()
    await expect(page.getByText('담았어요', { exact: true })).toBeFocused()
    expect(server.db.cn_cafes).toHaveLength(1)
    expect(server.db.cn_cafes[0]).toMatchObject({
      name: '喫茶ソワレ',
      name_alias: '소와레',
      provider: 'google',
      is_wishlist: true,
    })

    // 다시 열어도 마지막 추천이 남아 있음
    await page.reload()
    await expect(page.getByRole('heading', { name: '일본 교토 추천 2곳' })).toBeVisible()
  })

  test('키가 있으면 고른 모델에게 바로 묻고, 키는 서버로 보내지 않으며 로그아웃하면 지운다', async ({
    page,
  }) => {
    const server = await loginAsFake(page)
    const calls = await fakeAi(page, [
      { status: 402, json: { error: { code: 402 } } },
      {
        json: {
          choices: [{ finish_reason: 'stop', message: { content: ANSWER } }],
          usage: { cost: 0.0421 },
        },
      },
    ])
    await page.goto('/settings')
    const ai = page.getByRole('region', { name: '카페 추천 AI' })
    await ai.getByLabel('OpenRouter API 키').fill('sk-or-v1-test')
    await ai.getByRole('button', { name: '키 저장' }).click()
    await expect(ai.getByRole('status')).toHaveText(
      'API 키를 저장했어요. 브라우저를 닫으면 지워져요.',
    )
    await expect(ai.getByLabel('OpenRouter API 키')).toHaveValue('')
    await ai.getByRole('radio', { name: /저비용/ }).check()

    // 모델 바꾸기: 목록에 없으면 알리고, 있으면 이름과 가격을 채움
    await page.route('https://openrouter.ai/api/v1/models', (route) =>
      route.fulfill({
        json: {
          data: [
            {
              id: 'openai/gpt-7-luna',
              name: 'OpenAI: GPT-7 Luna',
              pricing: { prompt: '0.0000002', completion: '0.0000008' },
              supported_parameters: ['tools'],
            },
          ],
        },
      }),
    )
    const edit = ai.getByRole('button', { name: '저비용 모델 바꾸기' })
    await edit.click()
    const id = ai.getByRole('textbox', { name: '저비용 모델 ID' })
    await expect(id).toHaveValue('openai/gpt-6-luna')
    await id.fill('openai/gpt-9')
    await id.press('Enter')
    await expect(ai.getByRole('alert')).toContainText('없는 모델')
    expect(await axe(page)).toEqual([])
    await id.fill('openai/gpt-7-luna')
    await id.press('Enter')
    await expect(
      ai.getByRole('radio', { name: /저비용 GPT-7 Luna .*\$0\.2 \/ \$0\.8/ }),
    ).toBeChecked()
    await expect(edit).toBeFocused()
    expect(await axe(page)).toEqual([])

    await page.goto('/wishlist/recommend')
    await page.getByRole('radio', { name: '일본' }).check()
    await page.getByRole('textbox', { name: '도시' }).fill('교토')
    const ask = page.getByRole('button', { name: 'AI에게 바로 추천받기' })
    await ask.click()
    await expect(page.getByRole('alert')).toContainText('크레딧이 모자라요')
    await ask.click()
    await expect(page.getByRole('heading', { name: '일본 교토 추천 2곳' })).toBeFocused()
    await expect(page.getByText('약 $0.042')).toBeVisible()
    expect(calls).toHaveLength(2)
    expect(calls[1].auth).toBe('Bearer sk-or-v1-test')
    expect(calls[1].body.model).toBe('openai/gpt-7-luna')
    expect(JSON.stringify(calls[1].body)).toContain('대중적으로 인기 있는 카페')
    expect(JSON.stringify(server.writes)).not.toContain('sk-or')

    await page.goto('/settings')
    await page.getByRole('button', { name: '로그아웃' }).click()
    await expect(page).toHaveURL(/\/login/)
    // 로그인 화면으로 넘어간 바로 뒤에 지웁니다
    await expect
      .poll(() =>
        page.evaluate(() =>
          Object.keys(sessionStorage).filter((k) => k.startsWith('cn-openrouter-key')),
        ),
      )
      .toEqual([])
  })

  test('키는 새로고침해도 남지만 탭을 닫으면 사라지고, 예전에 저장한 키는 지운다', async ({
    page,
    context,
  }) => {
    await loginAsFake(page)
    await page.goto('/settings')
    await page.evaluate(() => localStorage.setItem('cn-openrouter-key:old', 'sk-or-old'))
    await page.getByLabel('OpenRouter API 키').fill('sk-or-v1-test')
    await page.getByRole('button', { name: '키 저장' }).click()
    await page.reload()
    await expect(page.getByRole('button', { name: '키 지우기' })).toBeVisible()
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('sk-or')

    const next = await context.newPage()
    await page.close()
    await loginAsFake(next)
    await next.goto('/settings')
    await expect(next.getByRole('button', { name: '키 저장' })).toBeVisible()
    await expect(next.getByRole('button', { name: '키 지우기' })).toHaveCount(0)
  })

  test('다른 사용자의 키는 쓰지 않고, 담지 못하면 그 항목에 알린다', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('cn-openrouter-key:someone', 'sk-or-x'))
    await loginAsFake(page)
    await page.goto('/wishlist/recommend')
    await page.getByRole('radio', { name: '일본' }).check()
    await page.getByRole('textbox', { name: '도시' }).fill('교토')
    await expect(page.getByRole('button', { name: 'AI에게 바로 추천받기' })).toHaveCount(0)
    await page.getByRole('button', { name: '프롬프트로 직접 물어보기' }).click()
    await page.getByRole('textbox', { name: '2. 받은 답을 통째로 붙여 넣으세요' }).fill(ANSWER)
    await page.getByRole('button', { name: '추천 목록 보기' }).click()
    await page.route('**/rest/v1/cn_cafes**', (route) =>
      route.request().method() === 'GET'
        ? route.fallback()
        : route.fulfill({ status: 500, json: {} }),
    )
    await page.getByRole('button', { name: '喫茶ソワレ 지도에서 찾아 담기' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /喫茶ソワレ/ })
      .click()
    await page.getByRole('button', { name: '이 매장 담기' }).click()
    const item = page.getByRole('listitem').filter({ hasText: '젤리 소다를' })
    await expect(item.getByRole('alert')).toContainText('담지 못했어요')
    await expect(item.getByRole('button', { name: /지도에서 찾아 담기/ })).toBeEnabled()
  })

  test('체크한 추천만 한꺼번에 담고, 확실히 찾지 못한 곳은 남겨 둔다', async ({ page }) => {
    const server = await loginAsFake(page)
    await page.goto('/wishlist/recommend')
    await page.getByRole('textbox', { name: '도시' }).fill('서울')
    await page.getByRole('button', { name: '프롬프트로 직접 물어보기' }).click()
    const cafe = (name: string, area: string) => ({ name, area, query: name })
    await page.getByRole('textbox', { name: '2. 받은 답을 통째로 붙여 넣으세요' }).fill(
      JSON.stringify({
        format: 'coffee-note-cafes',
        country: 'KR',
        city: '한국',
        cafes: [
          cafe('모노 로스터스', '서울 성수동'),
          cafe('영도 브루바', '부산 봉래동'),
          cafe('없는 카페', '서울 문래동'),
        ],
      }),
    )
    await page.getByRole('button', { name: '추천 목록 보기' }).click()
    const bulk = page.getByRole('button', { name: /한꺼번에 담기$/ })
    await expect(bulk).toHaveText('체크한 3곳 한꺼번에 담기')
    await page.getByRole('button', { name: '모두 해제' }).click()
    await expect(bulk).toHaveAttribute('aria-disabled', 'true')
    await page.getByRole('button', { name: '모두 선택' }).click()
    await page.getByRole('checkbox', { name: /^영도 브루바/ }).uncheck()
    await expect(bulk).toHaveText('체크한 2곳 한꺼번에 담기')
    expect(await axe(page)).toEqual([])

    await bulk.click()
    await expect(page.getByText('1곳을 담았어요. 1곳은 지도에서 확실히 찾지 못해')).toBeVisible()
    const item = (name: string) => page.getByRole('listitem').filter({ hasText: name })
    await expect(item('모노 로스터스')).toContainText('지도에서 찾은 매장: 모노 로스터스 · 서울')
    await expect(item('모노 로스터스').getByRole('checkbox')).toHaveCount(0)
    await expect(item('없는 카페')).toContainText('직접 골라 주세요')
    expect(server.db.cn_cafes.map((c) => [c.name, c.is_wishlist])).toEqual([
      ['모노 로스터스', true],
    ])

    // 남은 곳을 이어서 담음
    await page.getByRole('checkbox', { name: /^영도 브루바/ }).check()
    await bulk.click()
    await expect(page.getByText('1곳을 담았어요.', { exact: true })).toBeVisible()
    expect(server.db.cn_cafes).toHaveLength(2)
    expect(await axe(page)).toEqual([])
  })

  test('일본 추천을 한꺼번에 담으면 추천의 이름과 동네를 저장하고, 실패하면 다시 담을 수 있다', async ({
    page,
  }) => {
    const server = await loginAsFake(page)
    server.db.failOn = { table: 'cn_cafes', method: 'POST', nth: 1 }
    await page.goto('/wishlist/recommend')
    await page.getByRole('textbox', { name: '도시' }).fill('교토')
    await page.getByRole('button', { name: '프롬프트로 직접 물어보기' }).click()
    await page.getByRole('textbox', { name: '2. 받은 답을 통째로 붙여 넣으세요' }).fill(ANSWER)
    await page.getByRole('button', { name: '추천 목록 보기' }).click()
    await page.getByRole('checkbox', { name: /^없는 카페/ }).uncheck()
    const bulk = page.getByRole('button', { name: '체크한 1곳 한꺼번에 담기' })
    await bulk.click()
    await expect(page.getByText('1곳은 담지 못했어요. 다시 눌러 주세요.')).toBeVisible()
    await bulk.click()
    await expect(page.getByText('1곳을 담았어요.', { exact: true })).toBeVisible()
    expect(server.db.cn_cafes).toHaveLength(1)
    expect(server.db.cn_cafes[0]).toMatchObject({
      name: '喫茶ソワレ',
      name_alias: '소와레',
      city: '교토',
      district: '기온',
      is_wishlist: true,
    })
    expect(server.db.cn_cafes[0].address).toBeUndefined()
  })

  test('묻는 중에 그만둘 수 있다', async ({ page }) => {
    await page.addInitScript(
      (id) => sessionStorage.setItem(`cn-openrouter-key:${id}`, 'sk-or-v1-test'),
      FAKE_USER.id,
    )
    await loginAsFake(page)
    await page.route('https://openrouter.ai/api/**', () => new Promise<void>(() => {}))
    await page.goto('/wishlist/recommend')
    await page.getByRole('textbox', { name: '도시' }).fill('전주')
    await page.getByRole('button', { name: 'AI에게 바로 추천받기' }).click()
    await expect(page.getByText('인터넷에서 카페를 찾는 중이에요', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: '그만두기' }).click()
    await expect(page.getByRole('button', { name: 'AI에게 바로 추천받기' })).toBeFocused()
    await expect(page.getByRole('button', { name: 'AI에게 바로 추천받기' })).toBeEnabled()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  for (const theme of ['roastery', 'lab', 'kissaten'])
    test(`추천 결과 화면: 가로 스크롤 없음, 접근성 위반 없음 (${theme})`, async ({
      page,
    }, info) => {
      await setStoredTheme(page, theme)
      await loginAsFake(page, { theme, beginner_mode: true, default_country: 'JP' })
      await page.goto('/wishlist/recommend')
      await page.getByRole('textbox', { name: '도시' }).fill('교토')
      await page.getByRole('button', { name: '디저트' }).click()
      await page.getByRole('button', { name: '프롬프트로 직접 물어보기' }).click()
      await page.getByRole('textbox', { name: '2. 받은 답을 통째로 붙여 넣으세요' }).fill(ANSWER)
      await page.getByRole('button', { name: '추천 목록 보기' }).click()
      await expect(page.getByRole('heading', { name: '일본 교토 추천 2곳' })).toBeVisible()
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(0)
      expect(await axe(page)).toEqual([])
      await page.screenshot({ path: info.outputPath('recommend.png'), fullPage: true })
    })
})

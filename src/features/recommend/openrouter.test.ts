import { afterEach, describe, expect, it, vi } from 'vitest'
import { AiError, askAi } from './openrouter'

const ask = (signal = new AbortController().signal) =>
  askAi('질문', { key: 'sk-or-test', tier: 'low', signal })
const reply = (body: unknown, status = 200) => {
  const mock = vi.fn(async () => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', mock)
  return mock
}

afterEach(() => vi.unstubAllGlobals())

describe('askAi', () => {
  it('고른 모델에 웹 검색을 켜고 묻고, 답과 비용을 돌려준다', async () => {
    const mock = reply({
      choices: [{ finish_reason: 'stop', message: { content: '답' } }],
      usage: { cost: 0.012 },
    })
    expect(await ask()).toEqual({ text: '답', cost: 0.012 })
    const [, init] = mock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).toMatchObject({ Authorization: 'Bearer sk-or-test' })
    expect(JSON.parse(init.body as string)).toMatchObject({
      model: 'anthropic/claude-haiku-5.5',
      tools: [{ type: 'openrouter:web_search' }],
    })
  })

  it.each([
    [401, {}, /키가 맞지 않아요/],
    [402, {}, /크레딧/],
    [500, {}, /답하지 못했어요/],
    [200, { error: { code: 429 }, choices: [{ finish_reason: 'error' }] }, /몰려/],
    [200, { choices: [{ finish_reason: 'length', message: { content: '{' } }] }, /잘렸어요/],
    [200, { choices: [{ message: { content: '' } }] }, /답하지 못했어요/],
  ])('오류를 화면 문장으로 바꾼다 (%s %j)', async (status, body, message) => {
    reply(body, status)
    const error = await ask().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(AiError)
    expect((error as Error).message).toMatch(message)
  })

  it('취소는 오류 문장으로 바꾸지 않는다', async () => {
    const controller = new AbortController()
    vi.stubGlobal('fetch', async () => {
      controller.abort()
      throw new DOMException('aborted', 'AbortError')
    })
    await expect(ask(controller.signal)).rejects.not.toBeInstanceOf(AiError)
  })
})

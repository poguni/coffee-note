import { afterEach, describe, expect, it, vi } from 'vitest'
import { AiError, askAi, findAiModel } from './openrouter'

const ask = (signal = new AbortController().signal) =>
  askAi('질문', { key: 'sk-or-test', model: 'openai/gpt-6-luna', signal })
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
      model: 'openai/gpt-6-luna',
      tools: [{ type: 'openrouter:web_search' }],
    })
  })

  it.each([
    [401, {}, /키가 맞지 않아요/],
    [402, {}, /크레딧/],
    [404, {}, /설정에서 모델을 확인/],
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

  it('사진을 함께 보내면 웹 검색을 끄고, 못 읽는 모델이면 따로 알린다', async () => {
    const image = 'data:image/jpeg;base64,AAAA'
    const options = { key: 'k', model: 'a/b', signal: new AbortController().signal, image }
    const mock = reply({ choices: [{ message: { content: '{}' } }] })
    await askAi('읽어 줘', options)
    const [, init] = mock.mock.calls[0] as unknown as [string, RequestInit]
    const body = JSON.parse(init.body as string)
    expect(body.tools).toBeUndefined()
    expect(body.messages[0].content).toEqual([
      { type: 'text', text: '읽어 줘' },
      { type: 'image_url', image_url: { url: image } },
    ])
    reply({}, 404)
    await expect(askAi('읽어 줘', options)).rejects.toThrow(/사진을 읽지 못하는 모델/)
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

describe('findAiModel', () => {
  const listed = (id: string, tools = true) => ({
    id,
    name: 'OpenAI: GPT-7 Luna',
    pricing: { prompt: '0.00000015', completion: '0.0000006' },
    supported_parameters: tools ? ['tools'] : [],
  })

  it('모델 ID나 모델 페이지 주소로 찾아 이름과 가격을 채운다', async () => {
    reply({ data: [listed('openai/gpt-7-luna')] })
    const model = { model: 'openai/gpt-7-luna', name: 'GPT-7 Luna', price: '$0.15 / $0.6' }
    expect(await findAiModel(' openai/gpt-7-luna ')).toEqual(model)
    reply({ data: [listed('openai/gpt-7-luna')] })
    expect(await findAiModel('https://openrouter.ai/openai/gpt-7-luna?tab=api')).toEqual(model)
  })

  it.each([
    [{ data: [listed('other')] }, 200, /없는 모델/],
    [{ data: [listed('a/b', false)] }, 200, /쓸 수 없는 모델/],
    [{}, 500, /불러오지 못했어요/],
    [{}, 200, /불러오지 못했어요/],
  ])('쓸 수 없으면 까닭을 알린다 (%#)', async (body, status, message) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    reply(body, status)
    await expect(findAiModel('a/b')).rejects.toThrow(message)
  })
})

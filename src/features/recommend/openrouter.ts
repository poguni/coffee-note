/**
 * OpenRouter로 AI에게 직접 묻기 (구현 계획 9-2).
 * 키는 브라우저를 닫으면 지워지는 sessionStorage에, 모델 선택은 이 기기에 둡니다. 서버(Supabase)와 내보내기 파일에는 넣지 않습니다.
 */
const API = 'https://openrouter.ai/api/v1'
/** 키는 사용자마다 따로 둡니다 (로그인이 만료된 뒤 다른 사람이 로그인해도 앞사람의 키를 쓰지 않게) */
const KEY = 'cn-openrouter-key:'
const keyName = (userId: string) => `${KEY}${userId}`
const TIER = 'cn-ai-tier'
const MODELS = 'cn-ai-models'

export interface AiModel {
  /** OpenRouter 모델 ID */
  model: string
  name: string
  /** 100만 토큰당 입력 / 출력 달러 */
  price: string
}

/** 처음 정해 둔 모델 세 가지 (OpenRouter 모델 목록, 2026-12-25 확인). 설정에서 바꿀 수 있습니다 */
export const AI_TIERS = {
  high: {
    label: '고성능',
    model: 'anthropic/claude-sonnet-5.6',
    name: 'Claude Sonnet 5.6',
    price: '$2 / $10',
  },
  balanced: {
    label: '균형',
    model: 'google/gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    price: '$0.825 / $4.125',
  },
  low: {
    label: '저비용',
    model: 'openai/gpt-6-luna',
    name: 'GPT-6 Luna',
    price: '$0.1 / $0.5',
  },
} as const
export type AiTier = keyof typeof AI_TIERS
export const AI_TIER_KEYS = Object.keys(AI_TIERS) as AiTier[]

/** 한 번 물을 때 비용이 커지지 않게: 검색 횟수와 답 길이의 상한 */
const MAX_SEARCHES = 5
const MAX_TOKENS = 12_000

export function readAiKey(userId: string): string | null {
  try {
    return sessionStorage.getItem(keyName(userId))
  } catch {
    return null
  }
}

/** 저장했으면 true. 저장소를 쓸 수 없는 환경이면 false */
export function saveAiKey(userId: string, key: string): boolean {
  try {
    sessionStorage.setItem(keyName(userId), key)
    return true
  } catch {
    return false
  }
}

export function removeAiKey(userId: string): void {
  try {
    sessionStorage.removeItem(keyName(userId))
  } catch {
    // 저장소를 쓸 수 없으면 저장된 키도 없습니다
  }
}

/** 이 탭의 키를 모두 지웁니다. local이면 예전 버전이 브라우저를 닫아도 남게 저장한 키를 지웁니다 */
export function clearAiKeys(where: 'session' | 'local'): void {
  try {
    const storage = where === 'local' ? localStorage : sessionStorage
    for (const name of Object.keys(storage)) if (name.startsWith(KEY)) storage.removeItem(name)
  } catch {
    // 저장소를 쓸 수 없으면 저장된 키도 없습니다
  }
}

export function readAiTier(): AiTier {
  try {
    const saved = localStorage.getItem(TIER)
    return AI_TIER_KEYS.find((t) => t === saved) ?? 'balanced'
  } catch {
    return 'balanced'
  }
}

export function saveAiTier(tier: AiTier): void {
  try {
    localStorage.setItem(TIER, tier)
  } catch {
    // 저장하지 못하면 다음에 기본값(균형)으로 돌아갑니다
  }
}

type SavedModels = Partial<Record<AiTier, AiModel>>

function readSavedModels(): SavedModels {
  try {
    const raw = JSON.parse(localStorage.getItem(MODELS) ?? '{}') as SavedModels | null
    const saved: SavedModels = {}
    // 모양이 맞는 것만 씁니다
    for (const tier of AI_TIER_KEYS) {
      const m = raw?.[tier]
      if (m && [m.model, m.name, m.price].every((v) => typeof v === 'string')) saved[tier] = m
    }
    return saved
  } catch {
    return {}
  }
}

/** 단계마다 쓸 모델: 직접 바꾼 것이 있으면 그것, 없으면 처음 정해 둔 것 */
export function readAiModels(): Record<AiTier, AiModel> {
  return { ...AI_TIERS, ...readSavedModels() }
}

/** null이면 처음 정해 둔 모델로 되돌립니다. 저장하지 못하면 false */
export function saveAiModel(tier: AiTier, model: AiModel | null): boolean {
  try {
    const saved = readSavedModels()
    if (model) saved[tier] = model
    else delete saved[tier]
    localStorage.setItem(MODELS, JSON.stringify(saved))
    return true
  } catch {
    return false
  }
}

/** 화면에 그대로 보여 줄 문장을 담은 오류 */
export class AiError extends Error {}

interface ListedModel {
  id: string
  name: string
  pricing: { prompt: string; completion: string }
  supported_parameters?: string[]
}

/** 100만 토큰당 달러. 부르는 모델에 따라 달라지면 음수로 옵니다 */
function priceText({ prompt, completion }: ListedModel['pricing']): string {
  const [input, output] = [prompt, completion].map((p) => Number((Number(p) * 1e6).toFixed(3)))
  return input >= 0 && output >= 0 ? `$${input} / $${output}` : '그때그때 다름'
}

/** OpenRouter 모델 목록(키 없이 볼 수 있음)에서 찾아 이름과 가격을 채웁니다. 모델 페이지 주소도 받습니다 */
export async function findAiModel(text: string): Promise<AiModel> {
  const id = text
    .trim()
    .replace(/^https?:\/\/openrouter\.ai\/(models\/)?/, '')
    .replace(/[?#].*$|\/$/g, '')
  let list: ListedModel[]
  try {
    const res = await fetch(`${API}/models`)
    if (!res.ok) throw new Error(`models ${res.status}`)
    list = ((await res.json()) as { data: ListedModel[] }).data
    if (!Array.isArray(list)) throw new Error('models: no data')
  } catch (e) {
    console.error(e)
    throw new AiError('OpenRouter 모델 목록을 불러오지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
  }
  const found = list.find((m) => m.id.toLowerCase() === id.toLowerCase())
  if (!found)
    throw new AiError('OpenRouter에 없는 모델이에요. 모델 ID를 그대로 붙여 넣었는지 확인해 주세요.')
  // 웹 검색(도구)을 쓸 수 없거나 한꺼번에 모아 처리하는(batch) 모델로는 추천받을 수 없습니다
  if (!found.supported_parameters?.includes('tools') || found.id.endsWith(':batch'))
    throw new AiError(
      '카페 추천에 쓸 수 없는 모델이에요. 도구(tools)를 지원하는 모델을 골라 주세요.',
    )
  return {
    model: found.id,
    name: found.name.replace(/^[^:]+: /, ''),
    price: priceText(found.pricing),
  }
}

const RETRY = 'AI가 답하지 못했어요. 잠시 뒤에 다시 시도하거나 다른 모델을 골라 주세요.'
const NO_MODEL =
  'AI 모델을 쓸 수 없어요. 이름이 바뀌었거나 없어졌을 수 있으니 설정에서 모델을 확인해 주세요.'
const NO_IMAGE_MODEL =
  'AI 모델을 쓸 수 없거나 사진을 읽지 못하는 모델이에요. 설정에서 다른 모델을 골라 주세요.'
const STATUS_MESSAGE: Record<number, string> = {
  400: NO_MODEL,
  404: NO_MODEL,
  401: 'OpenRouter API 키가 맞지 않아요. 설정에서 키를 확인해 주세요.',
  402: 'OpenRouter 크레딧이 모자라요. 크레딧을 채우거나 저비용 모델을 골라 주세요.',
  403: 'OpenRouter가 요청을 막았어요. 키의 사용 한도와 권한을 확인해 주세요.',
  429: '요청이 몰려 있어요. 잠시 뒤에 다시 시도해 주세요.',
}

interface ChatResponse {
  error?: { code?: number }
  choices?: { finish_reason?: string; message?: { content?: string | null } }[]
  usage?: { cost?: number }
}

export interface AiAnswer {
  text: string
  /** 실제로 쓴 비용(달러). 알 수 없으면 null */
  cost: number | null
}

/** 웹 검색을 켜고 묻습니다. 사진(data 주소)을 함께 보내면 검색 없이 사진만 읽습니다. 취소하면 AbortError를 그대로 던집니다 */
export async function askAi(
  prompt: string,
  {
    key,
    model,
    signal,
    image,
  }: { key: string; model: string; signal: AbortSignal; image?: string },
): Promise<AiAnswer> {
  let status: number
  let body: ChatResponse | null
  try {
    const res = await fetch(`${API}/chat/completions`, {
      method: 'POST',
      signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'user',
            content: image
              ? [
                  { type: 'text', text: prompt },
                  { type: 'image_url', image_url: { url: image } },
                ]
              : prompt,
          },
        ],
        max_tokens: MAX_TOKENS,
        // 값이 undefined면 요청에 들어가지 않습니다
        tools: image
          ? undefined
          : [{ type: 'openrouter:web_search', parameters: { max_uses: MAX_SEARCHES } }],
      }),
    })
    status = res.status
    body = (await res.json().catch((e: unknown) => {
      if (signal.aborted) throw e
      return null
    })) as ChatResponse | null
  } catch (e) {
    if (signal.aborted) throw e
    throw new AiError('OpenRouter에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.')
  }
  // 처리 중에 난 오류는 200으로 오고 본문의 error에 적혀 있습니다
  const code = status === 200 ? body?.error?.code : status
  if (status !== 200 || !body || body.error) {
    const message = (code && STATUS_MESSAGE[code]) || RETRY
    throw new AiError(image && message === NO_MODEL ? NO_IMAGE_MODEL : message)
  }
  const choice = body.choices?.[0]
  const text = choice?.message?.content
  if (choice?.finish_reason === 'length')
    throw new AiError('AI의 답이 너무 길어 중간에 잘렸어요. 다시 시도해 주세요.')
  if (!text) throw new AiError(RETRY)
  return { text, cost: typeof body.usage?.cost === 'number' ? body.usage.cost : null }
}

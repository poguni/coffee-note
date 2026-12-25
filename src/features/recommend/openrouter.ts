/**
 * OpenRouter로 AI에게 직접 묻기 (구현 계획 9-2).
 * 키와 모델 선택은 이 기기에만 둡니다. 서버(Supabase)와 내보내기 파일에는 넣지 않습니다.
 */
const URL = 'https://openrouter.ai/api/v1/chat/completions'
/** 키는 사용자마다 따로 둡니다 (로그인이 만료된 뒤 다른 사람이 로그인해도 앞사람의 키를 쓰지 않게) */
const keyName = (userId: string) => `cn-openrouter-key:${userId}`
const TIER = 'cn-ai-tier'

/** 모델 세 가지. 가격은 100만 토큰당 입력/출력 달러 (OpenRouter 모델 목록, 2026-12-25 확인) */
export const AI_TIERS = {
  high: {
    label: '고성능',
    model: 'anthropic/claude-opus-5.6',
    name: 'Claude Opus 5.6',
    price: '$4 / $20',
  },
  balanced: {
    label: '균형',
    model: 'anthropic/claude-sonnet-5.6',
    name: 'Claude Sonnet 5.6',
    price: '$2 / $10',
  },
  low: {
    label: '저비용',
    model: 'anthropic/claude-haiku-5.5',
    name: 'Claude Haiku 5.5',
    price: '$0.1 / $0.5, 입력이 10만 토큰을 넘으면 $0.5 / $2.5',
  },
} as const
export type AiTier = keyof typeof AI_TIERS
export const AI_TIER_KEYS = Object.keys(AI_TIERS) as AiTier[]

/** 한 번 물을 때 비용이 커지지 않게: 검색 횟수와 답 길이의 상한 */
const MAX_SEARCHES = 5
const MAX_TOKENS = 12_000

export function readAiKey(userId: string): string | null {
  try {
    return localStorage.getItem(keyName(userId))
  } catch {
    return null
  }
}

/** 저장했으면 true. 저장소를 쓸 수 없는 환경이면 false */
export function saveAiKey(userId: string, key: string): boolean {
  try {
    localStorage.setItem(keyName(userId), key)
    return true
  } catch {
    return false
  }
}

export function removeAiKey(userId: string): void {
  try {
    localStorage.removeItem(keyName(userId))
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

/** 화면에 그대로 보여 줄 문장을 담은 오류 */
export class AiError extends Error {}

const RETRY = 'AI가 답하지 못했어요. 잠시 뒤에 다시 시도하거나 다른 모델을 골라 주세요.'
const STATUS_MESSAGE: Record<number, string> = {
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

/** 웹 검색을 켜고 묻습니다. 취소하면 AbortError를 그대로 던집니다 */
export async function askAi(
  prompt: string,
  { key, tier, signal }: { key: string; tier: AiTier; signal: AbortSignal },
): Promise<AiAnswer> {
  let status: number
  let body: ChatResponse | null
  try {
    const res = await fetch(URL, {
      method: 'POST',
      signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: AI_TIERS[tier].model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: MAX_TOKENS,
        tools: [{ type: 'openrouter:web_search', parameters: { max_uses: MAX_SEARCHES } }],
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
  if (status !== 200 || !body || body.error)
    throw new AiError((code && STATUS_MESSAGE[code]) || RETRY)
  const choice = body.choices?.[0]
  const text = choice?.message?.content
  if (choice?.finish_reason === 'length')
    throw new AiError('AI의 답이 너무 길어 중간에 잘렸어요. 다시 시도해 주세요.')
  if (!text) throw new AiError(RETRY)
  return { text, cost: typeof body.usage?.cost === 'number' ? body.usage.cost : null }
}

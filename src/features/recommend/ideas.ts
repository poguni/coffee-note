import { CAFE_TASTES, type CafeTasteId } from '../../content/cafeTastes'
import { COUNTRIES, COUNTRY_LABELS, type Country } from '../settings/api'

/** 카페 추천 (구현 계획 9-1): 앱에서 묻든 직접 묻든 같은 프롬프트와 같은 JSON을 씁니다 */
export interface IdeaRequest {
  country: Country
  city: string
  /** 비어 있으면 대중적으로 인기 있는 카페 */
  tastes: CafeTasteId[]
}

export interface CafeIdea {
  /** 현지 표기 (지도에서 찾을 이름) */
  name: string
  nameKo: string | null
  area: string | null
  reason: string | null
  menu: string | null
  url: string | null
  /** 매장 찾기에 넣을 검색어 */
  query: string
}

export interface IdeaResult {
  country: Country
  city: string
  ideas: CafeIdea[]
}

const FORMAT = 'coffee-note-cafes'
/** 부탁하는 매장 수와, 답에서 읽는 최대 수 */
const ASK_COUNT = 8
const MAX_IDEAS = 20

/** 양식의 name 자리에 적는 설명. 프롬프트를 답으로 잘못 넣었을 때 추천으로 읽지 않게도 씁니다 */
const NAME_HINT: Record<Country, string> = {
  KR: '카카오맵에 나오는 이름 그대로 (지점이 있으면 지점 이름까지)',
  JP: '구글 지도에 나오는 일본어 이름 그대로',
}

const AREA_HINT: Record<Country, string> = { KR: '서울 문래동', JP: '교토 기온' }

export function buildPrompt({ country, city, tastes }: IdeaRequest): string {
  const place = `${COUNTRY_LABELS[country]} ${city.trim()}`
  const wants = CAFE_TASTES.filter((t) => tastes.includes(t.id)).map((t) => `- ${t.prompt}`)
  const taste = wants.length
    ? `내 취향은 다음과 같아. 모두 맞는 곳을 앞에 두고, 부족하면 일부만 맞는 곳도 넣어 줘.\n${wants.join('\n')}`
    : '취향은 따로 정하지 않았어. 리뷰가 많고 평이 좋은, 대중적으로 인기 있는 카페로 골라 줘.'
  const query = country === 'JP' ? '일본어 이름과 일본어 도시 이름' : '매장 이름과 동네'
  return `${place}에서 갈 만한 카페를 ${ASK_COUNT}곳 추천해 줘.

${taste}

지킬 것
1. 기억에만 기대지 말고 반드시 인터넷에서 검색해 확인해 줘.
2. 지금 영업 중인 실제 매장만 넣어 줘. 폐업했거나 확인되지 않는 곳은 빼고, ${ASK_COUNT}곳이 안 되면 적게 넣어도 돼.
3. area에는 구 이름만 적지 말고, 주소를 확인해 도시와 동(동네) 이름까지 적어 줘.
4. 모르는 값은 지어내지 말고 null로 둬.
5. 답은 아래 양식의 JSON 코드 블록 하나로만 줘. JSON 안에 주석이나 출처 표시를 넣지 마.

\`\`\`json
{
  "format": "${FORMAT}",
  "country": "${country}",
  "city": ${JSON.stringify(city.trim())},
  "cafes": [
    {
      "name": "${NAME_HINT[country]}",
      "name_ko": "한국어로 읽는 이름. 이름이 이미 한국어면 null",
      "area": "도시와 동네를 함께, 한국어로 (예: ${AREA_HINT[country]})",
      "reason": "추천하는 까닭을 한국어로 한두 문장",
      "menu": "대표 메뉴나 원두 (한국어)",
      "url": "확인한 웹페이지 주소",
      "query": "지도에서 찾을 검색어: ${query}"
    }
  ]
}
\`\`\``
}

/** 답을 읽지 못했을 때 화면에 보여 줄 문장 */
export class IdeaParseError extends Error {}

function text(value: unknown, max: number): string | null {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null
}

/** 답에 든 주소는 믿을 수 없으므로 웹 주소만 링크로 씁니다 */
function webUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

const hasCafes = (data: unknown): boolean =>
  Boolean(data) && Array.isArray((data as { cafes?: unknown }).cafes)

/** AI의 답이 아니라 프롬프트에 적힌 양식인지 */
const isTemplate = (data: unknown): boolean =>
  (data as { cafes: ({ name?: unknown } | null)[] }).cafes.some((c) =>
    Object.values(NAME_HINT).some((hint) => hint === c?.name),
  )

/**
 * 답을 통째로 붙여 넣어도 되게 JSON만 읽습니다. 프롬프트까지 함께 복사한 대화일 수 있어 마지막 것을 고릅니다.
 * 코드 블록이 없으면(화면에서 긁어 복사한 답) 마지막 "format"이 든 '{'부터 읽습니다.
 */
function extractJson(answer: string): unknown {
  const blocks = [...answer.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1])
  for (const block of blocks.reverse()) {
    try {
      const data: unknown = JSON.parse(block)
      if (hasCafes(data) && !isTemplate(data)) return data
    } catch {
      // JSON이 아닌 코드 블록은 건너뜁니다
    }
  }
  const format = answer.lastIndexOf('"format"')
  const start = format < 0 ? answer.indexOf('{') : answer.lastIndexOf('{', format)
  const body = start < 0 ? '' : answer.slice(start, answer.lastIndexOf('}') + 1)
  if (!body) throw new IdeaParseError('답에서 추천 목록(JSON)을 찾지 못했어요.')
  try {
    return JSON.parse(body)
  } catch {
    throw new IdeaParseError(
      '추천 목록(JSON)이 중간에 잘렸거나 모양이 맞지 않아요. 답을 처음부터 끝까지 넣었는지 확인해 주세요.',
    )
  }
}

/** AI의 답 → 추천 목록. 나라·도시는 답에 적힌 것을 먼저 씁니다 (다른 조건으로 물은 답을 붙여 넣을 때) */
export function parseIdeas(
  answer: string,
  asked: Pick<IdeaRequest, 'country' | 'city'>,
): IdeaResult {
  const data = extractJson(answer) as { country?: unknown; city?: unknown; cafes?: unknown }
  if (!data || !Array.isArray(data.cafes))
    throw new IdeaParseError('카페 추천 양식이 아니에요. 앱에서 만든 프롬프트로 물어봐 주세요.')
  if (isTemplate(data))
    throw new IdeaParseError('프롬프트가 들어 있어요. AI가 준 답을 붙여 넣어 주세요.')
  const country = COUNTRIES.find((c) => c === data.country) ?? asked.country
  const city = text(data.city, 50) ?? asked.city.trim()
  const seen = new Set<string>()
  const ideas: CafeIdea[] = []
  for (const raw of data.cafes as unknown[]) {
    if (!raw || typeof raw !== 'object') continue
    const c = raw as Record<string, unknown>
    const name = text(c.name, 100)
    if (!name || seen.has(name)) continue
    seen.add(name)
    ideas.push({
      name,
      nameKo: text(c.name_ko, 100),
      area: text(c.area, 50),
      reason: text(c.reason, 400),
      menu: text(c.menu, 200),
      url: webUrl(c.url),
      query: text(c.query, 100) ?? `${name} ${city}`.trim(),
    })
    if (ideas.length === MAX_IDEAS) break
  }
  if (ideas.length === 0)
    throw new IdeaParseError(
      '추천할 만한 카페를 찾지 못했어요. 도시나 취향을 바꿔 다시 물어보세요.',
    )
  return { country, city, ideas }
}

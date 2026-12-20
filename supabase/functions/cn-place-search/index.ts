// 커피 노트 장소 검색 (PRD 7.3·7.5, 구현 계획 4.6)
// 브라우저에 REST 키를 드러내지 않도록 카카오 로컬 API를 서버에서 부릅니다.
// - { action: 'search', country: 'KR', query }  → 키워드 검색 (카페 분류를 앞에)
// - { action: 'reverse', lat, lng }             → 좌표로 주소 찾기 (지도에서 직접 위치를 지정할 때)
// - { action: 'building', query }               → 도로명 주소로 건물 이름 찾기 (매장을 저장할 때 한 번)
// 일본·기타 국가(구글 Places)는 M3에서 추가합니다.
// 비밀값: CN_KAKAO_REST_KEY (공용 프로젝트라 CN_ 접두사)

const KAKAO = 'https://dapi.kakao.com/v2/local'
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface KakaoPlace {
  id: string
  place_name: string
  category_name: string
  category_group_code: string
  phone: string
  address_name: string
  road_address_name: string
  x: string
  y: string
  place_url: string
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

/**
 * 사용자별 사용량 제한: 1분에 RATE_LIMIT번까지 (공용 프로젝트라 다른 앱 사용자도 부를 수 있어 카카오 쿼터를 지킴).
 * 함수 인스턴스 메모리에 적으므로 인스턴스가 여러 개면 느슨해지지만, 한 사용자의 연타·남용은 막습니다.
 */
const RATE_LIMIT = 60
const RATE_WINDOW_MS = 60_000
const calls = new Map<string, number[]>()

function overLimit(userId: string): boolean {
  const now = Date.now()
  const recent = (calls.get(userId) ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  recent.push(now)
  calls.set(userId, recent)
  if (calls.size > 5000) calls.clear() // 메모리가 끝없이 늘지 않게
  return recent.length > RATE_LIMIT
}

/** 게이트웨이가 서명을 확인한 JWT에서 사용자만 읽습니다. 로그인한 사용자(authenticated)가 아니면 null */
function signedInUser(req: Request): string | null {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const payload = token.split('.')[1]
  if (!payload) return null
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return claims.role === 'authenticated' && typeof claims.sub === 'string' ? claims.sub : null
  } catch {
    return null
  }
}

async function kakao(path: string, params: Record<string, string>, key: string) {
  const url = `${KAKAO}/${path}?${new URLSearchParams(params)}`
  const res = await fetch(url, { headers: { Authorization: `KakaoAK ${key}` } })
  if (!res.ok) throw new Error(`kakao ${res.status}`)
  return await res.json()
}

function toResult(p: KakaoPlace) {
  return {
    provider: 'kakao',
    placeId: p.id,
    name: p.place_name,
    address: p.address_name,
    roadAddress: p.road_address_name || null,
    lat: Number(p.y),
    lng: Number(p.x),
    category: p.category_name,
    isCafe: p.category_group_code === 'CE7',
    url: p.place_url,
  }
}

/** 카페 분류(CE7) 결과를 앞에, 그다음 전체 결과에서 겹치지 않는 것을 붙입니다 (로스터리 등이 카페로 분류되지 않는 경우) */
async function searchKorea(query: string, key: string) {
  const cafes = await kakao(
    'search/keyword.json',
    { query, category_group_code: 'CE7', size: '15' },
    key,
  )
  // 카페 결과만으로 15곳이 차면 전체 검색은 생략합니다 (쿼터 절약)
  const all =
    cafes.documents.length >= 15
      ? { documents: [] }
      : await kakao('search/keyword.json', { query, size: '15' }, key)
  const seen = new Set<string>()
  const merged: KakaoPlace[] = []
  for (const p of [...cafes.documents, ...all.documents] as KakaoPlace[]) {
    if (seen.has(p.id)) continue
    seen.add(p.id)
    merged.push(p)
  }
  return merged.slice(0, 15).map(toResult)
}

async function reverseKorea(lat: number, lng: number, key: string) {
  const data = await kakao('geo/coord2address.json', { x: String(lng), y: String(lat) }, key)
  const doc = data.documents?.[0]
  if (!doc) return null
  return {
    address: doc.address?.address_name ?? doc.road_address?.address_name ?? null,
    roadAddress: doc.road_address?.address_name ?? null,
    buildingName: doc.road_address?.building_name || null,
  }
}

/** 도로명 주소 → 건물 이름 (예: 서울 종로구 삼봉로 81 → 두산위브파빌리온). 층·호수는 카카오 API에 없음 */
async function buildingKorea(query: string, key: string) {
  const data = await kakao('search/address.json', { query, size: '1' }, key)
  return data.documents?.[0]?.road_address?.building_name || null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
  const userId = signedInUser(req)
  if (!userId) return json({ error: 'sign_in_required' }, 401)
  if (overLimit(userId)) return json({ error: 'too_many_requests' }, 429)

  const key = (Deno.env.get('CN_KAKAO_REST_KEY') ?? '').trim()
  if (!key) return json({ error: 'not_configured' }, 500)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json({ error: 'bad_request' }, 400)
  }

  try {
    if (body.action === 'search') {
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 100) : ''
      if (!query) return json({ results: [] })
      if (body.country !== 'KR') return json({ error: 'country_not_supported' }, 400)
      return json({ results: await searchKorea(query, key) })
    }
    if (body.action === 'reverse') {
      const lat = Number(body.lat)
      const lng = Number(body.lng)
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        Math.abs(lat) > 90 ||
        Math.abs(lng) > 180
      )
        return json({ error: 'bad_request' }, 400)
      return json({ address: await reverseKorea(lat, lng, key) })
    }
    if (body.action === 'building') {
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 200) : ''
      if (!query) return json({ buildingName: null })
      return json({ buildingName: await buildingKorea(query, key) })
    }
    return json({ error: 'bad_request' }, 400)
  } catch (e) {
    console.error('cn-place-search', e)
    return json({ error: 'upstream_failed' }, 502)
  }
})

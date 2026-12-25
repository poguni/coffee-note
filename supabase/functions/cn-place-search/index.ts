// 커피 노트 장소 검색 (PRD 7.3·7.5, 구현 계획 4.6)
// 브라우저에 REST 키를 드러내지 않도록 카카오 로컬 API를 서버에서 부릅니다.
// - { action: 'search', country: 'KR', query }  → 키워드 검색 (카페 분류를 앞에)
// - { action: 'reverse', lat, lng }             → 좌표로 주소 찾기 (지도에서 직접 위치를 지정할 때)
// - { action: 'building', query }               → 도로명 주소로 건물 이름 찾기 (매장을 저장할 때 한 번)
// - { action: 'search', country: 'JP', query }  → 구글 Places 텍스트 검색 (일본 안으로 한정, 일본어 원문)
// - { action: 'nearby', country, lat, lng }   → 그 자리 근처의 카페, 가까운 순 (사진 위치로 매장 추천, PRD P-05)
// - { action: 'details', placeId }              → 구글 장소의 좌표·주소 (좌표 30일 갱신, 주소 표시용)
// 구글 약관(구현 계획 M3-0): 이름·주소는 앱이 저장하지 않고, 좌표는 30일까지만 보관합니다.
// 비밀값: CN_KAKAO_REST_KEY, CN_GOOGLE_PLACES_KEY (공용 프로젝트라 CN_ 접두사)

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
  // 연결 오류 문구에는 주소(검색어·좌표)가 들어 있어 로그에 남기지 않습니다
  const res = await fetch(url, { headers: { Authorization: `KakaoAK ${key}` } }).catch(() => {
    throw new Error('kakao network')
  })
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

/** 근처로 보는 거리 (앱의 photoPlace.ts와 같음) */
const NEARBY_RADIUS_M = 300

async function nearbyKorea(lat: number, lng: number, key: string) {
  const data = await kakao(
    'search/category.json',
    {
      category_group_code: 'CE7',
      x: String(lng),
      y: String(lat),
      radius: String(NEARBY_RADIUS_M),
      sort: 'distance',
      size: '15',
    },
    key,
  )
  return (data.documents as KakaoPlace[]).map(toResult)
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

const GOOGLE = 'https://places.googleapis.com/v1'
/** 일본 전체를 덮는 사각형 (오키나와~홋카이도). 검색 결과를 이 안으로 한정합니다 */
const JAPAN = {
  rectangle: {
    low: { latitude: 20.0, longitude: 122.0 },
    high: { latitude: 46.0, longitude: 154.0 },
  },
}
/** 필요한 필드만 요청합니다 (Field Mask, 요금은 가장 비싼 필드의 SKU로 매겨짐: Text Search Pro) */
const SEARCH_FIELDS = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.addressComponents',
  'places.primaryTypeDisplayName',
  'places.types',
].join(',')
/** Place Details Essentials 필드만 */
const DETAILS_FIELDS = 'id,location,formattedAddress,addressComponents'

interface GooglePlace {
  id: string
  displayName?: { text: string }
  formattedAddress?: string
  location?: { latitude: number; longitude: number }
  // types가 빠진 구성 요소도 옵니다 (실제 응답에서 확인, 2026-12-22)
  addressComponents?: { longText?: string; shortText?: string; types?: string[] }[]
  primaryTypeDisplayName?: { text: string }
  types?: string[]
}

async function google(url: string, fields: string, key: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': fields,
    },
  })
  if (res.status === 404) return null // 없어진 장소
  if (!res.ok) throw new Error(`google ${res.status}`)
  return await res.json()
}

function inJapan(p: GooglePlace): boolean {
  return (p.addressComponents ?? []).some(
    (c) => (c.types ?? []).includes('country') && c.shortText === 'JP',
  )
}

function components(p: GooglePlace) {
  return (p.addressComponents ?? [])
    .filter((c) => c.longText)
    .map((c) => ({ text: c.longText!, types: c.types ?? [] }))
}

/** 구글 응답 → 앱의 매장 모양. 주소의 나라가 일본인 곳만 남깁니다 (검색 범위에 이웃 나라도 들어감) */
function toGoogleResults(places: GooglePlace[] | undefined) {
  return (places ?? [])
    .filter((p) => p.id && p.displayName?.text && p.location && inJapan(p))
    .map((p) => ({
      provider: 'google',
      placeId: p.id,
      name: p.displayName!.text,
      address: p.formattedAddress ?? '',
      roadAddress: null,
      lat: p.location!.latitude,
      lng: p.location!.longitude,
      category: p.primaryTypeDisplayName?.text ?? '',
      isCafe: (p.types ?? []).some((t) => t === 'cafe' || t === 'coffee_shop'),
      components: components(p),
    }))
}

/** 필드는 텍스트 검색과 같습니다 (요금: Nearby Search Pro) */
async function nearbyJapan(lat: number, lng: number, key: string) {
  const data = await google(`${GOOGLE}/places:searchNearby`, SEARCH_FIELDS, key, {
    method: 'POST',
    body: JSON.stringify({
      includedTypes: ['cafe', 'coffee_shop', 'coffee_roastery'],
      languageCode: 'ja',
      regionCode: 'JP',
      maxResultCount: 15,
      rankPreference: 'DISTANCE',
      locationRestriction: {
        circle: { center: { latitude: lat, longitude: lng }, radius: NEARBY_RADIUS_M },
      },
    }),
  })
  return toGoogleResults(data?.places)
}

async function searchJapan(query: string, key: string) {
  const data = await google(`${GOOGLE}/places:searchText`, SEARCH_FIELDS, key, {
    method: 'POST',
    body: JSON.stringify({
      textQuery: query,
      languageCode: 'ja',
      regionCode: 'JP',
      pageSize: 15,
      locationRestriction: JAPAN,
    }),
  })
  return toGoogleResults(data?.places)
}

/** 요청의 좌표. 숫자가 아니거나 범위를 벗어나면 null */
function point(body: Record<string, unknown>): { lat: number; lng: number } | null {
  const { lat, lng } = body
  if (typeof lat !== 'number' || typeof lng !== 'number') return null
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
    return null
  return { lat, lng }
}

async function detailsJapan(placeId: string, key: string) {
  const p = (await google(
    `${GOOGLE}/places/${encodeURIComponent(placeId)}?languageCode=ja&regionCode=JP`,
    DETAILS_FIELDS,
    key,
  )) as GooglePlace | null
  if (!p?.location) return null
  return {
    lat: p.location.latitude,
    lng: p.location.longitude,
    address: p.formattedAddress ?? null,
    components: components(p),
  }
}

function secret(name: string): string {
  return (Deno.env.get(name) ?? '').trim()
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
  const userId = signedInUser(req)
  if (!userId) return json({ error: 'sign_in_required' }, 401)
  if (overLimit(userId)) return json({ error: 'too_many_requests' }, 429)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json({ error: 'bad_request' }, 400)
  }

  const byCountry = body.action === 'search' || body.action === 'nearby'
  const isGoogle = (byCountry && body.country === 'JP') || body.action === 'details'
  if (byCountry && body.country !== 'KR' && body.country !== 'JP')
    return json({ error: 'country_not_supported' }, 400)
  const key = secret(isGoogle ? 'CN_GOOGLE_PLACES_KEY' : 'CN_KAKAO_REST_KEY')
  if (!key) return json({ error: 'not_configured' }, 500)

  try {
    if (body.action === 'search') {
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 100) : ''
      if (!query) return json({ results: [] })
      return json({
        results:
          body.country === 'JP' ? await searchJapan(query, key) : await searchKorea(query, key),
      })
    }
    if (body.action === 'details') {
      const placeId = typeof body.placeId === 'string' ? body.placeId.trim() : ''
      if (!/^[A-Za-z0-9_-]{1,300}$/.test(placeId)) return json({ error: 'bad_request' }, 400)
      return json({ place: await detailsJapan(placeId, key) })
    }
    if (body.action === 'reverse') {
      const at = point(body)
      if (!at) return json({ error: 'bad_request' }, 400)
      return json({ address: await reverseKorea(at.lat, at.lng, key) })
    }
    if (body.action === 'nearby') {
      const at = point(body)
      if (!at) return json({ error: 'bad_request' }, 400)
      return json({
        results:
          body.country === 'JP'
            ? await nearbyJapan(at.lat, at.lng, key)
            : await nearbyKorea(at.lat, at.lng, key),
      })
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

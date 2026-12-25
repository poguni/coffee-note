import type { Page, Route } from '@playwright/test'

/**
 * 화면 테스트용 메모리 DB (Supabase REST·Storage·Edge Function·카카오 SDK 대역).
 * 앱이 보내는 요청을 가로채 이 안의 배열에 읽고 씁니다. 실제 서버로는 아무 요청도 나가지 않습니다.
 * PostgREST의 필터(eq, in), 정렬, 한 행 응답(Accept: vnd.pgrst.object), 개수(HEAD + count)를 앱이 쓰는 만큼만 흉내 냅니다.
 */
type Row = Record<string, unknown>

export interface FakeDb {
  cn_cafes: Row[]
  cn_visits: Row[]
  cn_drinks: Row[]
  cn_beans: Row[]
  cn_photos: Row[]
  cn_bean_purchases: Row[]
  cn_collections: Row[]
  cn_collection_cafes: Row[]
  /** 올린 파일 경로와 형식 */
  uploads: { path: string; contentType: string }[]
  /** 지운 파일 경로 */
  removed: string[]
  placeCalls: Record<string, unknown>[]
  /**
   * 이 표·요청에서 500 오류를 냅니다 (실패 되돌리기 시험용).
   * nth가 있으면 그 번째 요청 한 번만 실패하고, 없으면 매번 실패합니다.
   */
  failOn: { table: string; method: string; nth?: number } | null
  /** failOn에 맞은 요청 수 */
  failSeen: number
  seq: number
}

export function emptyDb(): FakeDb {
  return {
    cn_cafes: [],
    cn_visits: [],
    cn_drinks: [],
    cn_beans: [],
    cn_photos: [],
    cn_bean_purchases: [],
    cn_collections: [],
    cn_collection_cafes: [],
    uploads: [],
    removed: [],
    placeCalls: [],
    failOn: null,
    failSeen: 0,
    seq: 0,
  }
}

/** 로그인한 가짜 사용자. DB의 기본값(auth.uid())처럼 새 행에 붙습니다. 행 id(8000-)와 겹치지 않게 합니다 */
export const FAKE_USER_ID = '00000000-0000-4000-9000-000000000001'

let counter = 0
const uuid = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`
const now = () => new Date(Date.now() + counter).toISOString()

/** 기본값을 채워 한 행을 넣습니다 (시드 데이터용으로도 씀) */
export function insertRow(db: FakeDb, table: keyof FakeDb, values: Row): Row {
  const base: Row = {
    id: uuid(),
    user_id: FAKE_USER_ID,
    created_at: now(),
    updated_at: now(),
  }
  if (table === 'cn_cafes')
    Object.assign(base, {
      tags: [],
      is_wishlist: false,
      wish_rating: null,
      wish_visited: false,
      wish_order: null,
      name_alias: null,
      memo: null,
      coords_fetched_at: null,
    })
  if (table === 'cn_visits')
    Object.assign(base, {
      is_detailed: false,
      visited_at: '2026-12-20',
      memo: null,
      rating_mood: null,
      rating_seat: null,
      rating_service: null,
      rating_value: null,
      revisit: null,
    })
  if (table === 'cn_beans') Object.assign(base, { varieties: [], roaster_notes: [] })
  if (table === 'cn_drinks')
    Object.assign(base, {
      seq: ++db.seq,
      drink_type: 'black',
      brew_method: null,
      temperature: null,
      note: null,
      flavor_tags: [],
      blind_tags: [],
      intensity: {},
      bean_id: null,
      size: null,
      price: null,
      currency: null,
      reorder: null,
      type_scores: {},
      qualities: [],
    })
  if (table === 'cn_photos') Object.assign(base, { drink_id: null, is_cover: false, sort_order: 0 })
  if (table === 'cn_bean_purchases')
    Object.assign(base, {
      purchased_on: '2026-12-20',
      price: null,
      currency: null,
      weight_g: null,
      roasted_on: null,
      memo: null,
    })
  // 기본 키가 (collection_id, cafe_id)라 id가 없음
  if (table === 'cn_collection_cafes') {
    delete base.id
    delete base.updated_at
  }
  const row = { ...base, ...values }
  if (table === 'cn_drinks') row.seq = base.seq // 트리거처럼 순번은 서버가 정함
  ;(db[table] as Row[]).push(row)
  return row
}

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'])

function matches(row: Row, params: URLSearchParams): boolean {
  for (const [col, expr] of params) {
    if (RESERVED.has(col)) continue
    const [op, ...rest] = expr.split('.')
    const value = rest.join('.')
    if (op === 'eq' && String(row[col]) !== value) return false
    if (op === 'lt' && !(row[col] !== null && String(row[col]) < value)) return false
    if (op === 'gte' && !(row[col] != null && Number(row[col]) >= Number(value))) return false
    if (op === 'lte' && !(row[col] != null && Number(row[col]) <= Number(value))) return false
    if (op === 'in') {
      const list = value
        .replace(/^\(|\)$/g, '')
        .split(',')
        .map((v) => v.replace(/^"|"$/g, ''))
      if (!list.includes(String(row[col]))) return false
    }
  }
  return true
}

/** 잔 행에 원두를 붙입니다 (bean:cn_beans(...) 임베드) */
function drinkWithBean(db: FakeDb, d: Row): Row {
  return { ...d, bean: db.cn_beans.find((b) => b.id === d.bean_id) ?? null }
}

function visitWithRelations(db: FakeDb, v: Row): Row {
  return {
    ...v,
    cafe: db.cn_cafes.find((c) => c.id === v.cafe_id) ?? null,
    photos: db.cn_photos.filter((p) => p.visit_id === v.id),
    drinks: db.cn_drinks.filter((d) => d.visit_id === v.id).map((d) => drinkWithBean(db, d)),
  }
}

/** DB 트리거 흉내: 매장에 방문이 붙으면 가 보고 싶은 곳 표시를 끔 (cn_visits_clear_wishlist) */
function clearWishlist(db: FakeDb, cafeId: unknown) {
  const cafe = db.cn_cafes.find((c) => c.id === cafeId)
  if (cafe) cafe.is_wishlist = false
}

async function handleRest(route: Route, db: FakeDb) {
  const req = route.request()
  const url = new URL(req.url())
  const table = url.pathname.split('/').pop() as keyof FakeDb
  const method = req.method()
  const params = url.searchParams
  const wantsObject = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
  const returning = (req.headers()['prefer'] ?? '').includes('return=representation')
  const rows = db[table] as Row[] | undefined
  if (!Array.isArray(rows))
    return route.fulfill({ status: 404, json: { message: `no table ${table}` } })
  if (db.failOn && db.failOn.table === table && db.failOn.method === method) {
    db.failSeen += 1
    if (db.failOn.nth === undefined || db.failOn.nth === db.failSeen)
      return route.fulfill({ status: 500, json: { message: 'fake failure' } })
  }
  // 실제 DB 제약 흉내: 방문당 사진 3장(트리거), 방문당 대표 사진 1장(부분 유일 인덱스)
  const photoRule = (visitId: unknown, id: unknown, cover: unknown) => {
    const others = db.cn_photos.filter((p) => p.visit_id === visitId && p.id !== id)
    if (id === undefined && others.length >= 3)
      return { code: 'P0001', message: '방문 한 번에 사진은 3장까지 올릴 수 있어요' }
    if (cover === true && others.some((p) => p.is_cover))
      return {
        code: '23505',
        message: 'duplicate key value violates unique constraint "cn_photos_one_cover"',
      }
    return null
  }

  const reply = (data: Row[], status = 200) => {
    if (wantsObject) {
      if (data.length === 0 && method === 'GET')
        return route.fulfill({ status: 406, json: { code: 'PGRST116' } })
      return route.fulfill({ status, json: data[0] ?? null })
    }
    return route.fulfill({ status, json: data })
  }

  if (method === 'HEAD') {
    const n = rows.filter((r) => matches(r, params)).length
    return route.fulfill({ status: 200, headers: { 'content-range': `*/${n}` }, body: '' })
  }
  if (method === 'GET') {
    let found = rows.filter((r) => matches(r, params))
    if (table === 'cn_visits') {
      found = found
        // select=* (내보내기)에는 실제 서버처럼 연결된 표를 붙이지 않습니다
        .map((v) => (params.get('select') === '*' ? v : visitWithRelations(db, v)))
        .sort(
          (a, b) =>
            String(b.visited_at).localeCompare(String(a.visited_at)) ||
            String(b.created_at).localeCompare(String(a.created_at)),
        )
    }
    if (table === 'cn_drinks' && (params.get('select') ?? '').includes('visit:')) {
      found = found.map((d) => ({
        ...drinkWithBean(db, d),
        visit: visitWithRelations(
          db,
          db.cn_visits.find((v) => v.id === d.visit_id)!,
        ),
      }))
    }
    if (table === 'cn_cafes') found = [...found].reverse()
    // 산 원두: 매장을 붙이고 최근에 산 것 먼저
    if (table === 'cn_bean_purchases' && params.get('select') !== '*')
      found = found
        .map((p) => ({ ...p, cafe: db.cn_cafes.find((c) => c.id === p.cafe_id) }) as Row)
        .sort(
          (a, b) =>
            String(b.purchased_on).localeCompare(String(a.purchased_on)) ||
            String(b.created_at).localeCompare(String(a.created_at)),
        )
    // 지도·가 보고 싶은 카페: visits:cn_visits(..., drinks:cn_drinks(...), photos:cn_photos(...)) 임베드
    if (table === 'cn_cafes' && (params.get('select') ?? '').includes('visits:'))
      found = found.map((c) => ({
        ...c,
        visits: db.cn_visits
          .filter((v) => v.cafe_id === c.id)
          .map((v) => ({
            ...v,
            drinks: db.cn_drinks.filter((d) => d.visit_id === v.id),
            photos: db.cn_photos.filter((p) => p.visit_id === v.id),
          })),
        purchases: db.cn_bean_purchases.filter((p) => p.cafe_id === c.id),
      }))
    if (table === 'cn_collections' && params.get('select') !== '*')
      found = found.map((c) => ({
        ...c,
        items: db.cn_collection_cafes.filter((x) => x.collection_id === c.id),
      }))
    const offset = Number(params.get('offset') ?? 0)
    const limit = Number(params.get('limit') ?? 0)
    if (offset || limit) found = found.slice(offset, limit ? offset + limit : undefined)
    if (wantsObject && found.length === 0) return route.fulfill({ status: 200, json: null })
    return reply(found)
  }
  if (method === 'POST') {
    const body = req.postDataJSON()
    if (table === 'cn_photos') {
      for (const v of Array.isArray(body) ? body : [body]) {
        const broken = photoRule(v.visit_id, undefined, v.is_cover)
        if (broken) return route.fulfill({ status: 400, json: broken })
      }
    }
    // 지워진 컬렉션이나 매장은 담을 수 없음 (외래 키)
    if (
      table === 'cn_collection_cafes' &&
      (Array.isArray(body) ? body : [body]).some(
        (v: Row) =>
          !db.cn_collections.some((c) => c.id === v.collection_id) ||
          !db.cn_cafes.some((c) => c.id === v.cafe_id),
      )
    )
      return route.fulfill({ status: 409, json: { code: '23503', message: 'foreign key' } })
    // 이미 담긴 매장은 건너뜀 (on conflict do nothing)
    const fresh = (Array.isArray(body) ? body : [body]).filter(
      (v: Row) =>
        table !== 'cn_collection_cafes' ||
        !rows.some((r) => r.collection_id === v.collection_id && r.cafe_id === v.cafe_id),
    )
    const inserted = fresh.map((v: Row) => insertRow(db, table, v))
    if (table === 'cn_visits') for (const v of inserted) clearWishlist(db, v.cafe_id)
    return returning ? reply(inserted, 201) : route.fulfill({ status: 201, body: '' })
  }
  if (method === 'PATCH') {
    const body = req.postDataJSON() as Row
    const changed = rows.filter((r) => matches(r, params))
    if (table === 'cn_photos') {
      for (const r of changed) {
        const broken = photoRule(body.visit_id ?? r.visit_id, r.id, body.is_cover)
        if (broken) return route.fulfill({ status: 400, json: broken })
      }
    }
    for (const r of changed) Object.assign(r, body, { updated_at: now() })
    if (table === 'cn_visits' && 'cafe_id' in body) clearWishlist(db, body.cafe_id)
    return returning ? reply(changed) : route.fulfill({ status: 204, body: '' })
  }
  if (method === 'DELETE') {
    const gone = rows.filter((r) => matches(r, params))
    // 방문이나 산 원두가 있는 매장은 지울 수 없음 (외래 키 on delete restrict)
    if (
      table === 'cn_cafes' &&
      gone.some((c) => [...db.cn_visits, ...db.cn_bean_purchases].some((v) => v.cafe_id === c.id))
    )
      return route.fulfill({ status: 409, json: { code: '23503', message: 'foreign key' } })
    ;(db[table] as Row[]) = rows.filter((r) => !gone.includes(r))
    // 잔을 지우면 그 잔의 음료 사진은 연결만 풀립니다 (on delete set null)
    if (table === 'cn_drinks')
      for (const p of db.cn_photos) if (gone.some((d) => d.id === p.drink_id)) p.drink_id = null
    if (table === 'cn_visits') {
      const ids = new Set(gone.map((v) => v.id))
      db.cn_drinks = db.cn_drinks.filter((d) => !ids.has(d.visit_id))
      db.cn_photos = db.cn_photos.filter((p) => !ids.has(p.visit_id))
    }
    // 컬렉션이나 매장을 지우면 담은 표시도 지워짐 (on delete cascade)
    if (table === 'cn_collections' || table === 'cn_cafes') {
      const col = table === 'cn_cafes' ? 'cafe_id' : 'collection_id'
      const ids = new Set(gone.map((r) => r.id))
      db.cn_collection_cafes = db.cn_collection_cafes.filter((x) => !ids.has(x[col]))
    }
    return route.fulfill({ status: 204, body: '' })
  }
  return route.fulfill({ status: 405, body: '' })
}

/** 1×1 PNG (서명된 사진 주소로 돌려주는 그림) */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64',
)

async function handleStorage(route: Route, db: FakeDb) {
  const req = route.request()
  const url = new URL(req.url())
  const path = decodeURIComponent(url.pathname.replace(/^.*\/storage\/v1\/object\//, ''))
  if (req.method() === 'GET')
    return route.fulfill({ status: 200, contentType: 'image/png', body: PNG })
  if (req.method() === 'POST' && path.startsWith('sign/cn-photos')) {
    const { paths } = req.postDataJSON() as { paths: string[] }
    return route.fulfill({
      json: paths.map((p) => ({
        path: p,
        signedURL: `/object/sign/cn-photos/${p}?token=fake`,
        error: null,
      })),
    })
  }
  if (req.method() === 'DELETE') {
    const { prefixes } = req.postDataJSON() as { prefixes: string[] }
    db.removed.push(...prefixes)
    return route.fulfill({ json: [] })
  }
  if (req.method() === 'POST' || req.method() === 'PUT') {
    const filePath = path.replace(/^cn-photos\//, '')
    db.uploads.push({ path: filePath, contentType: req.headers()['content-type'] ?? '' })
    return route.fulfill({ json: { Key: path, Id: uuid() } })
  }
  return route.fulfill({ status: 405, body: '' })
}

/** 장소 검색 결과 (카카오 응답을 Edge Function이 바꾼 모양) */
export const FAKE_PLACES = [
  {
    provider: 'kakao',
    placeId: '1001',
    name: '모노 로스터스',
    address: '서울 성동구 성수동2가 315-63',
    roadAddress: '서울 성동구 연무장길 1',
    lat: 37.5446,
    lng: 127.0559,
    category: '음식점 > 카페',
    isCafe: true,
    url: 'https://place.map.kakao.com/1001',
  },
  {
    provider: 'kakao',
    placeId: '1002',
    name: '영도 브루바',
    address: '부산 영도구 봉래동2가 1',
    roadAddress: null,
    lat: 35.09,
    lng: 129.04,
    category: '음식점 > 카페',
    isCafe: true,
    url: 'https://place.map.kakao.com/1002',
  },
]

/** 구글 장소 검색 결과 (Places 텍스트 검색 응답을 Edge Function이 바꾼 모양) */
export const FAKE_GOOGLE_PLACES = [
  {
    provider: 'google',
    placeId: 'ChIJ-soiree',
    name: '喫茶ソワレ',
    address: '日本、〒600-8001 京都府京都市下京区真町95',
    roadAddress: null,
    lat: 35.0037,
    lng: 135.7697,
    category: '喫茶店',
    isCafe: true,
    components: [
      { text: '日本', types: ['country', 'political'] },
      { text: '京都府', types: ['administrative_area_level_1', 'political'] },
      { text: '京都市', types: ['locality', 'political'] },
      { text: '下京区', types: ['sublocality_level_1', 'political'] },
      { text: '真町', types: ['sublocality_level_2', 'political'] },
    ],
  },
]

/**
 * 카카오맵 SDK 대역: 지도 가운데를 옮기면 idle 이벤트를 부릅니다 (window.__fakeMap).
 * 커스텀 오버레이는 지도 엘리먼트 안에 내용을 그대로 붙입니다 (핀 버튼을 누를 수 있게).
 */
const KAKAO_STUB = `
window.kakao = { maps: {
  load: function (cb) { cb() },
  LatLng: function (lat, lng) { this.getLat = function () { return lat }; this.getLng = function () { return lng } },
  LatLngBounds: function () { this.extend = function () {} },
  Map: function (el, o) {
    var self = this; self._idle = []; self.c = o.center; self.el = el; el.setAttribute('data-fake-map', '1'); window.__fakeMap = self
    self.getCenter = function () { return self.c }
    self.setCenter = function (c) { self.c = c; self._idle.forEach(function (f) { f() }) }
    self.relayout = function () {}
    self.setLevel = function () {}
    self.setBounds = function () {}
    self.panTo = function (c) { self.c = c }
  },
  Polyline: function (o) {
    var self = this
    self.setMap = function (m) { if (m) { self.m = m; m.el.setAttribute('data-journey', String(o.path.length)); m.el.setAttribute('data-journey-color', o.strokeColor) } else if (self.m) self.m.el.removeAttribute('data-journey') }
  },
  CustomOverlay: function (o) {
    var self = this; self.content = o.content; self.map = null
    self.setMap = function (m) { self.map = m; if (m) m.el.appendChild(self.content); else self.content.remove() }
    self.setPosition = function () {}
    if (o.map) self.setMap(o.map)
  },
  event: { addListener: function (t, type, fn) { if (type === 'idle') { t._idle.push(fn); fn() } } }
} }`

/**
 * 구글 지도 JavaScript API 대역: 불러오기(js-api-loader의 콜백), 지도, 고급 마커, 묶음 핀이 쓰는 만큼만.
 * 마커를 지도에 올리면 내용 엘리먼트를 지도 엘리먼트 안에 붙입니다 (window.__fakeGmap).
 */
const GOOGLE_STUB = `
(function () {
  var g = window.google = window.google || {}; var m = g.maps = g.maps || {};
  function on(target, type, fn) { (target._ls = target._ls || {}); (target._ls[type] = target._ls[type] || []).push(fn); return { remove: function () {} } }
  function LatLng(a, b) { this._a = a; this._b = b }
  LatLng.prototype.lat = function () { return this._a }; LatLng.prototype.lng = function () { return this._b }
  function LatLngBounds() { this.pts = [] }
  LatLngBounds.prototype.extend = function (p) { this.pts.push(p); return this }
  LatLngBounds.prototype.getCenter = function () { return new LatLng(0, 0) }
  function Map(el, o) { this.el = el; this.c = o.center || { lat: 0, lng: 0 }; this.zoom = o.zoom || 5; this.mapId = o.mapId; el.setAttribute('data-fake-gmap', o.mapId || ''); window.__fakeGmap = this }
  Map.prototype.getZoom = function () { return this.zoom }
  Map.prototype.setZoom = function (z) { this.zoom = z }
  Map.prototype.getCenter = function () { return new LatLng(this.c.lat, this.c.lng) }
  Map.prototype.setCenter = function (c) { this.c = c; ((this._ls || {}).idle || []).forEach(function (f) { f() }) }
  Map.prototype.panTo = function () {}
  Map.prototype.fitBounds = function () { this.zoom = 10 }
  Map.prototype.getProjection = function () { return {} }
  Map.prototype.getBounds = function () { return null }
  Map.prototype.addListener = function (t, f) { var r = on(this, t, f); if (t === 'idle') f(); return r }
  function OverlayView() {}
  OverlayView.prototype.setMap = function (map) { var prev = this.__map; this.__map = map; if (map) { if (this.onAdd) this.onAdd() } else if (prev && this.onRemove) this.onRemove() }
  OverlayView.prototype.getMap = function () { return this.__map }
  OverlayView.prototype.getProjection = function () { return {} }
  function AdvancedMarkerElement(o) { this.position = o.position; this.content = o.content || document.createElement('div'); this.title = o.title || ''; this._map = null; if (o.title) this.content.setAttribute('title', o.title); if (o.map) this.map = o.map }
  Object.defineProperty(AdvancedMarkerElement.prototype, 'map', {
    get: function () { return this._map },
    set: function (v) { this._map = v; if (v) v.el.appendChild(this.content); else this.content.remove() }
  })
  AdvancedMarkerElement.prototype.addListener = function (t, f) { this.content.addEventListener('click', f); return { remove: function () {} } }
  function Polyline(o) { this.m = o.map; this.m.el.setAttribute('data-journey', String(o.path.length)); this.m.el.setAttribute('data-journey-color', o.icons[0].icon.strokeColor) }
  Polyline.prototype.setMap = function (v) { if (!v) this.m.el.removeAttribute('data-journey') }
  m.LatLng = LatLng; m.LatLngBounds = LatLngBounds; m.Map = Map; m.OverlayView = OverlayView
  m.marker = { AdvancedMarkerElement: AdvancedMarkerElement }
  m.event = { trigger: function () {}, addListener: function (t, type, fn) { return on(t, type, fn) }, removeListener: function () {} }
  m.importLibrary = function (name) { return Promise.resolve(name === 'maps' ? { Map: Map, Polyline: Polyline } : name === 'marker' ? { AdvancedMarkerElement: AdvancedMarkerElement } : {}) }
  if (m.__ib__) m.__ib__()
})()`

export async function installFakeBackend(page: Page, db: FakeDb) {
  await page.route('**/rest/v1/cn_*', (route) => handleRest(route, db))
  await page.route('**/storage/v1/object/**', (route) => handleStorage(route, db))
  await page.route('**/functions/v1/cn-place-search', async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    db.placeCalls.push(body)
    if (body.action === 'reverse')
      return route.fulfill({
        json: {
          address: {
            address: '서울 중구 태평로1가 31',
            roadAddress: '서울 중구 세종대로 110',
            buildingName: '서울특별시청',
          },
        },
      })
    if (body.action === 'building')
      return route.fulfill({
        json: { buildingName: body.query === '서울 성동구 연무장길 1' ? '모노빌딩' : null },
      })
    if (body.action === 'details') {
      const g = FAKE_GOOGLE_PLACES.find((p) => p.placeId === body.placeId)
      return route.fulfill({
        json: {
          place: g
            ? { lat: g.lat, lng: g.lng, address: g.address, components: g.components }
            : null,
        },
      })
    }
    // 사진 근처: 위도·경도 0.003도(300m쯤) 안의 매장
    if (body.action === 'nearby') {
      const pool = body.country === 'JP' ? FAKE_GOOGLE_PLACES : FAKE_PLACES
      return route.fulfill({
        json: {
          results: (pool as { lat: number; lng: number }[]).filter(
            (p) =>
              Math.abs(p.lat - Number(body.lat)) < 0.003 &&
              Math.abs(p.lng - Number(body.lng)) < 0.003,
          ),
        },
      })
    }
    const q = String(body.query ?? '')
    const pool: { name: string; address: string }[] =
      body.country === 'JP' ? FAKE_GOOGLE_PLACES : FAKE_PLACES
    return route.fulfill({
      json: { results: pool.filter((p) => p.name.includes(q) || p.address.includes(q)) },
    })
  })
  await page.route('**/dapi.kakao.com/v2/maps/sdk.js*', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: KAKAO_STUB }),
  )
  await page.route('**/maps.googleapis.com/maps/api/js*', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: GOOGLE_STUB }),
  )
}

/** 시드: 기록 한 건(매장·방문·한 잔)을 넣고 한 잔의 id를 돌려줍니다 */
export function seedRecord(
  db: FakeDb,
  opts: {
    cafe?: Row
    visit?: Row
    drink?: Row
    photos?: Row[]
  } = {},
): { drinkId: string; visitId: string; cafeId: string } {
  const cafe = insertRow(db, 'cn_cafes', {
    name: '모노 로스터스',
    country: 'KR',
    city: '서울',
    district: '성수',
    city_en: 'SEOUL',
    address: '서울 성동구 성수동2가 315-63',
    road_address: '서울 성동구 연무장길 1',
    building_name: '모노빌딩',
    provider: 'kakao',
    provider_place_id: '1001',
    lat: 37.5446,
    lng: 127.0559,
    ...opts.cafe,
  })
  const visit = insertRow(db, 'cn_visits', {
    cafe_id: cafe.id,
    visited_at: '2026-12-14',
    ...opts.visit,
  })
  const drink = insertRow(db, 'cn_drinks', {
    visit_id: visit.id,
    name: '에티오피아 구지',
    drink_type: 'black',
    brew_method: 'pour_over',
    temperature: 'hot',
    overall: 9,
    note: '식을수록 레몬 사탕 같은 단맛!',
    ...opts.drink,
  })
  for (const p of opts.photos ?? []) insertRow(db, 'cn_photos', { visit_id: visit.id, ...p })
  return { drinkId: String(drink.id), visitId: String(visit.id), cafeId: String(cafe.id) }
}

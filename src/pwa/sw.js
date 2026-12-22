// 커피 노트 서비스 워커 (PWA, 구현 계획 5-1, 여행 수첩 src/pwa/sw.js에서 옮김)
// 빌드할 때 vite.config.ts의 pwaServiceWorker가 아래 두 값을 채워 dist/sw.js로 내보냅니다.
// - 앱 파일(화면 코드, 용어 사전 데이터 포함)과 아이콘·대표 그림은 설치할 때 미리 저장해 인터넷 없이도 열립니다.
// - 사진은 본 것만 저장하고, 오래된 것부터 지워 개수를 넘지 않게 합니다.
// - 기록 데이터(Supabase)와 지도·장소 검색 요청은 건드리지 않습니다.

const VERSION = '__CN_VERSION__'
const PRECACHE = /** @type {string[]} */ (JSON.parse('__CN_PRECACHE__'))

const APP_CACHE = `cn-app-${VERSION}`
const FONT_CACHE = 'cn-fonts'
const PHOTO_CACHE = 'cn-photos'
const PHOTO_LIMIT = 300
const FONT_LIMIT = 80
// 앱 테마 글꼴만 저장합니다 (구글 지도 스크립트가 받는 글꼴 등은 건드리지 않음)
const THEME_FONTS = ['Gowun', 'Nanum', 'IBM Plex', 'Hahmlet', 'Noto']
const THEME_FONT_PATHS = ['/s/gowun', '/s/nanum', '/s/ibmplex', '/s/hahmlet', '/s/noto']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('cn-app-') && k !== APP_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // 화면 주소: 새 버전을 먼저 받고, 인터넷이 없으면 저장한 앱 첫 화면
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match('/index.html', { cacheName: APP_CACHE }).then((r) => r ?? Response.error()),
      ),
    )
    return
  }

  if (url.origin === self.location.origin) {
    // 앱 파일(이름에 내용 해시가 붙어 바뀌지 않음)과 아이콘·그림: 저장한 것 먼저
    event.respondWith(
      caches
        .match(request, { ignoreVary: true })
        .then((hit) => hit ?? fetchAndPut(request, APP_CACHE)),
    )
    return
  }

  // 테마 글꼴 (Google Fonts): 글꼴 목록(css)은 테마 글꼴일 때만, 글꼴 파일은 그 목록이 가리키는 것
  const themeCss =
    url.hostname === 'fonts.googleapis.com' &&
    url.searchParams.getAll('family').some((f) => THEME_FONTS.some((t) => f.startsWith(t)))
  const fontFile =
    url.hostname === 'fonts.gstatic.com' && THEME_FONT_PATHS.some((p) => url.pathname.startsWith(p))
  if (themeCss || fontFile) {
    event.respondWith(staleWhileRevalidate(event, request, FONT_CACHE))
    return
  }

  // 사진: 임시 주소(token)는 매번 바뀌므로 token을 뺀 주소로 저장합니다
  if (url.pathname.includes('/storage/v1/object/sign/cn-photos/')) {
    event.respondWith(photo(request, url))
  }
  // 그 밖의 요청(Supabase 데이터·로그인, 카카오·구글 지도)은 건드리지 않습니다
})

async function fetchAndPut(request, cacheName) {
  const response = await fetch(request)
  if (response.ok) {
    const cache = await caches.open(cacheName)
    await cache.put(request, response.clone())
  }
  return response
}

async function staleWhileRevalidate(event, request, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(request, { ignoreVary: true })
  const fresh = fetch(request)
    .then(async (response) => {
      // 내용을 알 수 없는 응답(opaque)은 저장 공간을 크게 차지하므로 저장하지 않습니다
      if (response.ok) {
        await cache.put(request, response.clone())
        await trim(cache, FONT_LIMIT)
      }
      return response
    })
    .catch(() => hit ?? Response.error())
  // 저장한 것을 먼저 돌려줘도, 새로 받아 저장하는 일이 끝날 때까지 서비스 워커를 살려 둡니다
  event.waitUntil(fresh.catch(() => undefined))
  return hit ?? fresh
}

/** 먼저 넣은 것부터 지워 개수를 넘지 않게 합니다 */
async function trim(cache, limit) {
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - limit)).map((k) => cache.delete(k)))
}

async function photo(request, url) {
  const key = url.origin + url.pathname
  const cache = await caches.open(PHOTO_CACHE)
  const hit = await cache.match(key)
  if (hit) return hit
  // 저장 공간을 덜 차지하도록 CORS로 받아 봅니다 (안 되면 원래 요청 그대로)
  const response = await fetch(request.url, { mode: 'cors', credentials: 'omit' }).catch(() =>
    fetch(request),
  )
  if (response.ok) {
    await cache.put(key, response.clone())
    await trim(cache, PHOTO_LIMIT)
  }
  return response
}

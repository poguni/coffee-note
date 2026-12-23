import { expect, test as base, type Page } from '@playwright/test'
import { emptyDb, installFakeBackend, type FakeDb } from './fakeDb'

/**
 * 화면 테스트용 가짜 로그인과 가짜 서버 응답.
 * 실제 계정·데이터 없이 로그인 후 화면을 확인하려고, 기기에 저장되는 Supabase 로그인 정보를 미리 넣고
 * cn_ 테이블 요청을 가로채 정해진 값을 돌려줍니다. 테스트가 실제 DB에 쓰는 일은 없습니다.
 */
export const PROJECT_REF = 'exsxsbqrjuwnvdssohae'
export const FAKE_USER = { id: '00000000-0000-4000-8000-000000000001', email: 'tester@example.com' }

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

/** 가짜 로그인 정보. expired면 접근 토큰이 이미 만료된 것 (오프라인에서 토큰을 새로 받지 못하는 경우) */
export function fakeSession(expired = false) {
  const exp = Math.floor(Date.now() / 1000) + (expired ? -3600 : 3600)
  const accessToken = [
    base64url({ alg: 'HS256', typ: 'JWT' }),
    base64url({ sub: FAKE_USER.id, email: FAKE_USER.email, role: 'authenticated', exp }),
    'signature',
  ].join('.')
  return {
    access_token: accessToken,
    refresh_token: 'fake-refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    user: {
      id: FAKE_USER.id,
      email: FAKE_USER.email,
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: '2026-12-01T00:00:00Z',
    },
  }
}

export type FakeSettings = {
  theme: string
  beginner_mode: boolean
  default_country: string
  photo_quality?: string
  last_map_tab?: string | null
  help_counts?: Record<string, number>
}

export interface FakeServer {
  /** cn_settings에 저장(upsert)한 본문들 */
  writes: Record<string, unknown>[]
  /** 서버에 있는 설정 행 (null: 아직 행이 없는 첫 로그인) */
  settings: FakeSettings | null
  /** 보낸 로그아웃 요청 주소들 */
  logouts: string[]
  /** 기록·매장·사진의 메모리 DB */
  db: FakeDb
}

export interface FakeOptions {
  /** 설정을 읽는 응답을 늦춥니다 (ms). 불러오는 동안의 경합을 재현할 때 씁니다 */
  settingsDelay?: number
  /** 미리 채워 둔 메모리 DB */
  db?: FakeDb
  /** 처음 시음 가이드를 아직 보지 않은 기기 (기본은 본 것으로 해 다른 테스트를 가리지 않게) */
  firstRun?: boolean
}

/** 페이지를 열기 전에 테마(기기 저장값)를 정합니다 */
export async function setStoredTheme(page: Page, theme: string) {
  await page.addInitScript((t) => localStorage.setItem('cn-theme', t), theme)
}

export async function loginAsFake(
  page: Page,
  settings: FakeSettings | null = { theme: 'roastery', beginner_mode: true, default_country: 'KR' },
  options: FakeOptions = {},
): Promise<FakeServer> {
  const server: FakeServer = {
    writes: [],
    settings: settings && { ...settings },
    logouts: [],
    db: options.db ?? emptyDb(),
  }
  // 기록 표·사진·장소 검색·지도 SDK (cn_settings는 아래에서 따로 다룸: 나중에 등록한 경로가 먼저 처리됨)
  await installFakeBackend(page, server.db)
  if (!options.firstRun) await page.addInitScript(() => localStorage.setItem('cn-guide-seen', '1'))
  await page.addInitScript(([key, session]) => localStorage.setItem(key, JSON.stringify(session)), [
    `sb-${PROJECT_REF}-auth-token`,
    fakeSession(),
  ] as const)
  await page.route('**/rest/v1/cn_settings**', async (route) => {
    const req = route.request()
    if (req.method() === 'POST') {
      // upsert: 행이 없으면 만들고, 있으면 합칩니다. ignoreDuplicates(첫 로그인 행 만들기)는 있는 행을 그대로 둡니다
      const body = req.postDataJSON() as Record<string, unknown>
      const ignore = (req.headers()['prefer'] ?? '').includes('ignore-duplicates')
      server.writes.push(body)
      const { user_id: _userId, ...values } = body
      void _userId
      if (!server.settings) {
        server.settings = {
          theme: 'roastery',
          beginner_mode: true,
          default_country: 'KR',
          ...values,
        } as FakeSettings
      } else if (!ignore) {
        Object.assign(server.settings, values)
      }
      return route.fulfill({ status: 201, json: [] })
    }
    if (req.method() === 'PATCH') {
      if (server.settings) Object.assign(server.settings, req.postDataJSON())
      return route.fulfill({ status: 204, body: '' })
    }
    if (options.settingsDelay) await new Promise((r) => setTimeout(r, options.settingsDelay))
    // maybeSingle()은 한 행을 객체로 받으려 할 수 있으므로 Accept 헤더에 맞춰 돌려줍니다
    const wantsObject = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
    const rows = server.settings ? [server.settings] : []
    return route.fulfill({ json: wantsObject ? (server.settings ?? null) : rows })
  })
  // 인증 요청이 실제 서버로 나가지 않게 막고, 로그아웃 요청은 기록합니다
  await page.route('**/auth/v1/**', (route) => {
    const url = route.request().url()
    if (url.includes('/logout')) {
      server.logouts.push(url)
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({ status: 200, json: {} })
  })
  return server
}

export const test = base
export { expect }

/** 홈의 기록 카드 역할: 데스크톱은 아래 상세 패널을 바꾸는 선택 버튼(L-06), 그 밖에는 상세로 가는 링크 */
export function cardRole(info: { project: { name: string } }): 'button' | 'link' {
  return info.project.name === 'desktop' ? 'button' : 'link'
}

/** 홈의 최근 기록 목록 (데스크톱 홈에는 같은 매장 이름의 지도 핀도 있어 카드는 이 안에서 찾습니다) */
export function recentList(page: Page) {
  return page.locator('section[aria-labelledby="recent-title"]')
}

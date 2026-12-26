import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query'
import { countryAt } from '../record/photoPlace'
import { useState } from 'react'
import type { Country } from './api'

/**
 * 현재 위치로 나라 고르기 (PRD 7.2·7.3). 켠 기기에서만 위치를 물어 매장 찾기와 지도에서 먼저 고를 나라를 정합니다.
 * 좌표는 이 기기에서 나라를 나누는 데만 쓰고, 저장하거나 서버로 보내지 않습니다.
 */

const STORE = 'cn-here-country'
const KEY = ['here-country'] as const
const TIMEOUT_MS = 5000
const FRESH_MS = 10 * 60 * 1000

/** 위치 권한이 기기마다 다르므로 켜고 끈 것도 계정이 아니라 이 기기에 둡니다 */
export function readHereOn(): boolean {
  try {
    return localStorage.getItem(STORE) === '1'
  } catch {
    return false
  }
}

function storeHereOn(on: boolean) {
  try {
    if (on) localStorage.setItem(STORE, '1')
    else localStorage.removeItem(STORE)
  } catch {
    // 저장소를 막은 브라우저에서는 앱을 새로 열 때 다시 꺼집니다
  }
}

/** 지금 있는 나라. 한국·일본 밖이면 null, 위치를 막았으면 'denied', 찾지 못했으면 'failed' */
type Located = Country | null | 'denied' | 'failed'

function locate(): Promise<Located> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve('failed')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(countryAt({ lat: coords.latitude, lng: coords.longitude })),
      (e) => resolve(e.code === e.PERMISSION_DENIED ? 'denied' : 'failed'),
      { timeout: TIMEOUT_MS, maximumAge: FRESH_MS },
    )
  })
}

/** 켜기: 브라우저가 위치 사용을 묻습니다. 막으면 켜지 않습니다 */
export async function turnOnHere(qc: QueryClient): Promise<Located> {
  const found = await locate()
  if (found === 'denied') return found
  storeHereOn(true)
  qc.setQueryData<Country | null>(KEY, found === 'failed' ? null : found)
  return found
}

export function turnOffHere(qc: QueryClient) {
  storeHereOn(false)
  qc.setQueryData<Country | null>(KEY, null)
}

/** 지금 있는 나라 (꺼 두었거나 알 수 없으면 null). 앱을 열 때 미리 찾아 두고, 오래되면 다시 찾습니다 */
export function useHereCountry(signedIn = true): { here: Country | null; locating: boolean } {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      // 브라우저가 위치 사용을 묻는 창을 그대로 두어도 화면이 계속 기다리지 않게 합니다
      const answer = locate()
      const late = new Promise<'late'>((r) => setTimeout(() => r('late'), TIMEOUT_MS))
      const first = await Promise.race([answer, late])
      if (first === 'late')
        void answer.then((found) => {
          if (found === 'KR' || found === 'JP') qc.setQueryData<Country | null>(KEY, found)
        })
      const found = first === 'late' ? 'failed' : first
      if (found === 'denied') return null
      // 잠깐 못 찾은 것이면 앞서 찾은 나라를 그대로 씁니다
      return found === 'failed' ? (qc.getQueryData<Country | null>(KEY) ?? null) : found
    },
    // 끈 뒤 화면이 다시 그려지지 않아도 위치를 묻지 않도록, 그때그때 읽습니다
    enabled: () => signedIn && readHereOn(),
    networkMode: 'always',
    staleTime: FRESH_MS,
    gcTime: Infinity,
  })
  // 찾는 중에 껐으면 늦게 온 답을 쓰지 않습니다
  return { here: readHereOn() ? (data ?? null) : null, locating: isLoading }
}

/** 화면을 열 때의 나라 (지도용). 보는 중에 위치가 늦게 오거나 바뀌어도 탭이 넘어가지 않게 처음 값을 지킵니다 */
export function useHereCountryAtOpen(): { here: Country | null; locating: boolean } {
  const { here, locating } = useHereCountry()
  const [opened, setOpened] = useState<{ here: Country | null } | null>(null)
  if (!opened && !locating) setOpened({ here })
  return { here: opened ? opened.here : here, locating: !opened && locating }
}

import { QueryClient } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { readHereOn, turnOffHere, turnOnHere } from './hereCountry'

type Ok = (p: { coords: { latitude: number; longitude: number } }) => void
type Fail = (e: { code: number; PERMISSION_DENIED: number }) => void
const stub = (answer: (ok: Ok, fail: Fail) => void) =>
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: answer } })

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

it.each([
  ['도쿄', 35.68, 139.76, 'JP'],
  ['서울', 37.56, 126.98, 'KR'],
  ['타이베이', 25.03, 121.56, null],
])(
  '켜면 지금 있는 나라를 찾고, 좌표는 남기지 않는다: %s',
  async (_, latitude, longitude, country) => {
    const qc = new QueryClient()
    stub((ok) => ok({ coords: { latitude, longitude } }))
    expect(await turnOnHere(qc)).toBe(country)
    expect(qc.getQueryData(['here-country'])).toBe(country)
    expect({ ...localStorage }).toEqual({ 'cn-here-country': '1' })
    turnOffHere(qc)
    expect(readHereOn()).toBe(false)
    expect(qc.getQueryData(['here-country'])).toBeNull()
  },
)

it('위치를 막으면 켜지 않고, 잠깐 못 찾은 것이면 켠다', async () => {
  const qc = new QueryClient()
  stub((_, fail) => fail({ code: 1, PERMISSION_DENIED: 1 }))
  expect(await turnOnHere(qc)).toBe('denied')
  expect(readHereOn()).toBe(false)
  stub((_, fail) => fail({ code: 3, PERMISSION_DENIED: 1 }))
  expect(await turnOnHere(qc)).toBe('failed')
  expect(readHereOn()).toBe(true)
})

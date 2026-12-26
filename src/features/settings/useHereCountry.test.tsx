import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { turnOffHere, useHereCountry } from './hereCountry'

type Ok = (p: { coords: { latitude: number; longitude: number } }) => void
const TOKYO = { coords: { latitude: 35.68, longitude: 139.76 } }
const TAIPEI = { coords: { latitude: 25.03, longitude: 121.56 } }

const ask = vi.fn<(ok: Ok) => void>()
let qc: QueryClient
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const open = () =>
  renderHook(() => useHereCountry(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    ),
  })

beforeEach(() => {
  vi.useFakeTimers()
  qc = new QueryClient()
  ask.mockReset()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: ask },
  })
  localStorage.setItem('cn-here-country', '1')
})
afterEach(() => {
  qc.clear()
  focusManager.setFocused(undefined)
  vi.useRealTimers()
  localStorage.clear()
})

it('나라를 못 정한 채 끄면, 한참 뒤 앱으로 돌아와도 위치를 묻지 않는다', async () => {
  ask.mockImplementation((ok) => ok(TAIPEI))
  open()
  await wait(0)
  expect(ask).toHaveBeenCalledTimes(1)
  act(() => turnOffHere(qc))
  await wait(11 * 60 * 1000)
  act(() => focusManager.setFocused(false))
  act(() => focusManager.setFocused(true))
  await wait(0)
  expect(ask).toHaveBeenCalledTimes(1)
})

it('찾는 중에 끄면 늦게 온 답을 쓰지 않는다', async () => {
  const { result, rerender } = open()
  await wait(0)
  act(() => turnOffHere(qc))
  act(() => ask.mock.calls[0][0](TOKYO))
  await wait(0)
  rerender()
  expect(result.current.here).toBeNull()
})

it('5초 안에 답이 없으면 기다리지 않고, 뒤늦게 허용하면 그 나라를 쓴다', async () => {
  const { result } = open()
  expect(result.current.locating).toBe(true)
  await wait(5010)
  expect(result.current).toEqual({ here: null, locating: false })
  act(() => ask.mock.calls[0][0](TOKYO))
  await wait(0)
  expect(result.current.here).toBe('JP')
})

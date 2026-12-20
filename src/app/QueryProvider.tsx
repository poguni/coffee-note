import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useRef, type ReactNode } from 'react'
import { useAuth } from '../features/auth/AuthContext'
import { queryClient } from './queryClient'

/** 서버 데이터 캐시. 로그인한 계정이 바뀌면(로그아웃 포함) 앞 계정의 데이터가 보이지 않도록 비웁니다. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const { loading, user } = useAuth()
  const userId = user?.id ?? null
  /** 마지막으로 확인한 계정 (undefined: 아직 확인 전) */
  const shown = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (loading) return
    if (shown.current !== undefined && shown.current !== userId) queryClient.clear()
    shown.current = userId
  }, [loading, userId])
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

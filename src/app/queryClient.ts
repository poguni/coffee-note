import { QueryClient } from '@tanstack/react-query'

/** 서버 데이터 캐시 하나 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

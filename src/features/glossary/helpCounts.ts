import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { glossaryTerm, type GlossaryTerm } from '../../content/glossary'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthContext'

/** 용어 id → 도움말을 연 횟수 (cn_settings.help_counts, PRD H-06) */
export type HelpCounts = Record<string, number>

const countsKey = (userId: string) => ['help-counts', userId] as const

async function fetchCounts(): Promise<HelpCounts> {
  const { data, error } = await supabase.from('cn_settings').select('help_counts').maybeSingle()
  if (error) throw error
  const raw = data?.help_counts
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(
    Object.entries(raw).filter((e): e is [string, number] => typeof e[1] === 'number'),
  )
}

export function useHelpCounts(userId: string | undefined) {
  return useQuery({
    queryKey: countsKey(userId ?? ''),
    queryFn: fetchCounts,
    enabled: Boolean(userId),
  })
}

/** 앞의 저장이 끝난 뒤 다음 것을 세어, 연달아 열어도 횟수가 빠지지 않게 합니다 */
let queue: Promise<void> = Promise.resolve()
let last = { id: '', at: 0 }

/** 용어 도움말을 열 때마다 한 번 셉니다. 세지 못해도 도움말 보기에는 영향이 없습니다 */
function countHelp(qc: QueryClient, userId: string, termId: string): void {
  // 같은 용어가 바로 이어서 두 번 불리면(개발 모드의 효과 두 번 실행) 한 번만 셉니다
  const now = Date.now()
  if (last.id === termId && now - last.at < 500) return
  last = { id: termId, at: now }
  queue = queue
    .then(async () => {
      const counts = await fetchCounts()
      const next = { ...counts, [termId]: (counts[termId] ?? 0) + 1 }
      // 설정 행이 아직 없으면 만들지 않습니다 (행은 SettingsSync가 이 기기의 테마로 만듦)
      const { error } = await supabase
        .from('cn_settings')
        .update({ help_counts: next })
        .eq('user_id', userId)
      if (error) throw error
      qc.setQueryData(countsKey(userId), next)
    })
    .catch((e) => console.warn('용어를 본 횟수를 저장하지 못했어요', e))
}

/** 용어를 열 때마다 본 횟수를 셉니다 (H-06). 로그인하지 않았거나 용어 사전에 없는 항목이면 세지 않습니다 */
export function useCountHelp(termId: string | undefined) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const userId = user?.id
  useEffect(() => {
    if (userId && termId) countHelp(qc, userId, termId)
  }, [qc, userId, termId])
}

/** 자주 열어 본 용어: 두 번 이상 연 것부터 많은 순 */
export function frequentTerms(counts: HelpCounts, limit = 5): GlossaryTerm[] {
  return Object.entries(counts)
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .flatMap(([id]) => glossaryTerm(id) ?? [])
    .slice(0, limit)
}

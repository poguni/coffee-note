import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { average } from '../../lib/score'
import { CAFE_COLUMNS, recordKeys, UUID } from '../record/api'
import type { Cafe, DrinkRecord } from '../record/types'

export type CafeDetail = Cafe & { memo: string | null; is_wishlist: boolean }

/** 매장 상세의 매장 (메모 포함). 기록과 함께 새로 불러오도록 recordKeys.all 아래에 둡니다 */
export function useCafeDetail(id: string | undefined) {
  return useQuery({
    queryKey: [...recordKeys.all, 'cafe', id ?? ''],
    enabled: Boolean(id),
    queryFn: async (): Promise<CafeDetail | null> => {
      if (!UUID.test(id!)) return null
      const { data, error } = await supabase
        .from('cn_cafes')
        .select(`${CAFE_COLUMNS}, memo, is_wishlist`)
        .eq('id', id!)
        .maybeSingle()
      if (error) throw error
      return data ? ({ ...data, tags: data.tags ?? [] } as CafeDetail) : null
    },
  })
}

/** 매장 메모·특징 태그 저장 (매장의 모든 방문에 함께 보임) */
export async function saveCafeNotes(id: string, memo: string, tags: string[]): Promise<void> {
  const { error } = await supabase
    .from('cn_cafes')
    .update({ memo: memo.trim() || null, tags })
    .eq('id', id)
  if (error) throw error
}

/** 매장 상세 요약: 방문 수(방문 단위), 잔 수, 평균 점수, 최근 방문일 */
export function cafeStats(records: DrinkRecord[]) {
  const visits = new Set(records.map((r) => r.visitId))
  return {
    visits: visits.size,
    drinks: records.length,
    avgStars: average(records.map((r) => r.stars)),
    lastVisitedAt: records.reduce<string | null>(
      (last, r) => (!last || r.visitedAt > last ? r.visitedAt : last),
      null,
    ),
  }
}

import { useQuery } from '@tanstack/react-query'
import { currencyFor } from '../../content/options'
import { todayISO } from '../../lib/dates'
import { supabase } from '../../lib/supabase'
import { recordKeys } from '../record/api'
import type { Cafe } from '../record/types'

/** 원두 구매 기록 (PRD R-08, cn_bean_purchases) */
export interface Purchase {
  id: string
  name: string
  purchased_on: string
  price: number | null
  currency: string | null
  weight_g: number | null
  roasted_on: string | null
  memo: string | null
  cafe: Pick<Cafe, 'id' | 'name' | 'name_alias' | 'country'>
}

// 매장 이름을 고치면 함께 새로 불러오도록 recordKeys.all 아래에 둡니다
export const purchasesKey = [...recordKeys.all, 'purchases'] as const

/** 모든 구매 기록 (최근에 산 것 먼저). 매장 상세는 이 가운데 그 매장 것만 보여 줍니다 */
export function usePurchases() {
  return useQuery({
    queryKey: purchasesKey,
    queryFn: async (): Promise<Purchase[]> => {
      const { data, error } = await supabase
        .from('cn_bean_purchases')
        .select(
          'id, name, purchased_on, price, currency, weight_g, roasted_on, memo, cafe:cn_cafes(id, name, name_alias, country)',
        )
        .order('purchased_on', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as unknown as Purchase[]
    },
  })
}

/** 입력 칸의 값 (숫자도 글자로) */
export interface PurchaseInput {
  name: string
  purchasedOn: string
  price: string
  weight: string
  roastedOn: string
  memo: string
}

export function toInput(p: Purchase | null): PurchaseInput {
  return {
    name: p?.name ?? '',
    purchasedOn: p?.purchased_on ?? todayISO(),
    price: p?.price?.toString() ?? '',
    weight: p?.weight_g?.toString() ?? '',
    roastedOn: p?.roasted_on ?? '',
    memo: p?.memo ?? '',
  }
}

/** 빈 칸은 null로. 통화는 매장 나라를 따릅니다 (B-03) */
export function toValues(input: PurchaseInput, country: string) {
  const price = input.price === '' ? null : Number(input.price)
  return {
    name: input.name.trim(),
    purchased_on: input.purchasedOn,
    price,
    currency: price === null ? null : currencyFor(country).code,
    // 0g은 적지 않은 것으로 봅니다
    weight_g: Number(input.weight) || null,
    roasted_on: input.roastedOn || null,
    memo: input.memo.trim() || null,
  }
}

/** id가 있으면 고치고, 없으면 새로 적습니다. 고칠 기록이 그 사이 지워졌으면 'gone' */
export async function savePurchase(
  cafe: Pick<Cafe, 'id' | 'country'>,
  id: string | null,
  input: PurchaseInput,
): Promise<'saved' | 'gone'> {
  const values = toValues(input, cafe.country)
  const table = supabase.from('cn_bean_purchases')
  if (id) {
    const { data, error } = await table.update(values).eq('id', id).select('id')
    if (error) throw error
    return data.length > 0 ? 'saved' : 'gone'
  }
  const { error } = await table.insert({ ...values, cafe_id: cafe.id })
  if (error) throw error
  return 'saved'
}

export async function deletePurchase(id: string): Promise<void> {
  const { error } = await supabase.from('cn_bean_purchases').delete().eq('id', id)
  if (error) throw error
}

const money = (amount: number, currency: string | null) =>
  `${amount.toLocaleString('ko-KR')}${currency === 'JPY' ? '엔' : '원'}`

/** "18,000원 · 200g · 100g에 9,000원". 적지 않은 것은 뺍니다 */
export function priceText({ price, currency, weight_g }: Purchase): string {
  return [
    price !== null && money(price, currency),
    weight_g !== null && `${weight_g.toLocaleString('ko-KR')}g`,
    // 100g을 샀으면 값이 같아 다시 적지 않습니다
    price !== null &&
      weight_g !== null &&
      weight_g !== 100 &&
      `100g에 ${money(Math.round((price / weight_g) * 100), currency)}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** 원과 엔을 섞지 않고 따로 더합니다. 가격을 적은 것이 없는 통화는 뺍니다 */
export function purchaseTotals(purchases: Purchase[]): { code: 'KRW' | 'JPY'; text: string }[] {
  return (['KRW', 'JPY'] as const).flatMap((code) => {
    const mine = purchases.filter((p) => p.price !== null && p.currency === code)
    if (mine.length === 0) return []
    return [
      {
        code,
        text: money(
          mine.reduce((sum, p) => sum + p.price!, 0),
          code,
        ),
      },
    ]
  })
}

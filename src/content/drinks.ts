/** 음료 유형과 추출 방식 (PRD 5.5, 구현 계획 3장 3) */

export type DrinkType = 'black' | 'milk' | 'cream' | 'signature' | 'decaf'

export const DRINK_TYPE_LABEL: Record<DrinkType, string> = {
  black: '블랙커피',
  milk: '우유 음료',
  cream: '크림 음료',
  signature: '시그니처',
  decaf: '디카페인',
}

/** 추출 방식: 한국어 이름과, 일본 매장 노선 표기에 쓰는 일본어 이름 */
export const BREW_METHODS: Record<string, { ko: string; ja: string }> = {
  pour_over: { ko: '핸드드립', ja: 'ハンドドリップ' },
  espresso: { ko: '에스프레소', ja: 'エスプレッソ' },
  americano: { ko: '아메리카노', ja: 'アメリカーノ' },
  cold_brew: { ko: '콜드브루', ja: 'コールドブリュー' },
  flannel: { ko: '넬드립', ja: 'ネルドリップ' },
  siphon: { ko: '사이펀', ja: 'サイフォン' },
  aeropress: { ko: '에어로프레스', ja: 'エアロプレス' },
  french_press: { ko: '프렌치프레스', ja: 'フレンチプレス' },
}

/** 빠른 기록의 음료 유형 칩 5개 → DB 값 */
export interface QuickType {
  id: string
  label: string
  drink_type: DrinkType
  brew_method: string | null
}

export const QUICK_TYPES: QuickType[] = [
  { id: 'pour_over', label: '핸드드립', drink_type: 'black', brew_method: 'pour_over' },
  { id: 'espresso', label: '에스프레소', drink_type: 'black', brew_method: 'espresso' },
  { id: 'americano', label: '아메리카노', drink_type: 'black', brew_method: 'americano' },
  { id: 'milk', label: '라떼·우유', drink_type: 'milk', brew_method: null },
  { id: 'signature', label: '시그니처', drink_type: 'signature', brew_method: null },
]

/** 저장된 값에 맞는 칩 (자세한 기록에서 다른 방식을 골랐으면 없음) */
export function quickTypeOf(drinkType: string, brewMethod: string | null): QuickType | null {
  return (
    QUICK_TYPES.find((t) => t.drink_type === drinkType && t.brew_method === brewMethod) ??
    QUICK_TYPES.find((t) => t.drink_type === drinkType && t.brew_method === null) ??
    null
  )
}

/** 카드·상세에 쓰는 "어떻게 마셨나": 추출 방식이 있으면 그 이름, 없으면 음료 유형 */
export function servedLabel(
  drinkType: string,
  brewMethod: string | null,
  lang: 'ko' | 'ja' = 'ko',
) {
  if (brewMethod && BREW_METHODS[brewMethod]) return BREW_METHODS[brewMethod][lang]
  return DRINK_TYPE_LABEL[drinkType as DrinkType] ?? ''
}

export type PhotoKind = 'drink' | 'bean' | 'cafe'
export const PHOTO_KIND_LABEL: Record<PhotoKind, string> = {
  drink: '음료',
  bean: '원두 카드',
  cafe: '매장',
}

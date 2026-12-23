import type { DrinkRecord, VisitRating } from './types'

/** 매장 평가를 하나도 매기지 않은 방문 */
export const NO_VISIT_RATING: VisitRating = {
  ratings: { rating_mood: 0, rating_seat: 0, rating_service: 0, rating_value: 0 },
  revisit: null,
  memo: null,
}

/** 빠른 기록만 있는 한 잔의 자세한 항목 (미리보기·시험 데이터용) */
export const NO_DETAIL: Pick<
  DrinkRecord,
  | 'typeScores'
  | 'blindTags'
  | 'qualities'
  | 'reorder'
  | 'size'
  | 'price'
  | 'currency'
  | 'bean'
  | 'visit'
  | 'visitDrinkCount'
> = {
  typeScores: {},
  blindTags: [],
  qualities: [],
  reorder: null,
  size: null,
  price: null,
  currency: null,
  bean: null,
  visit: NO_VISIT_RATING,
  visitDrinkCount: 1,
}

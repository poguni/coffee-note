import { servedLabel } from '../../content/drinks'
import { shortDate } from '../../lib/dates'
import { cafeAddress } from '../../lib/places'
import { recordNo } from '../../lib/recordNo'
import type { DrinkRecord } from '../../features/record/types'

/** 카드에 보이는 글자 (세 테마가 같은 데이터에서 뽑음) */
export function cardText(record: DrinkRecord) {
  const { cafe } = record
  // 도로명 주소 + 건물 이름 (2026-12-21 사용자 요청). 주소가 없으면 도시·동네
  const place =
    cafeAddress(cafe) ||
    [cafe.city, cafe.district].filter(Boolean).join(' ') ||
    (cafe.country === 'JP' ? '일본' : '한국')
  const served = servedLabel(record.drinkType, record.brewMethod)
  const drink = served && !record.name.includes(served) ? `${record.name} · ${served}` : record.name
  // 킷사텐 노선 표기: "SEOUL · 성수 → 핸드드립" (일본 매장은 일본어 추출 방식)
  const from = [cafe.city_en ?? cafe.city, cafe.district].filter(Boolean).join(' · ')
  const to = servedLabel(record.drinkType, record.brewMethod, cafe.country === 'JP' ? 'ja' : 'ko')
  return {
    cafeName: cafe.name_alias ? `${cafe.name} (${cafe.name_alias})` : cafe.name,
    place,
    date: shortDate(record.visitedAt),
    drink,
    code: recordNo(cafe.country, record.seq),
    route: [from, to].filter(Boolean).join(' → '),
    countryLabel: cafe.country === 'JP' ? '일본' : '한국',
    tags: record.flavorTags.slice(0, 2),
  }
}

/** 미니 레이더 순서 (강도 6항목, PRD 5.3) */
export const RADAR_KEYS = ['aroma', 'acidity', 'sweetness', 'bitterness', 'body', 'finish'] as const

/** 강도 값(1~5)을 육각형 좌표로. 값이 하나도 없으면 null */
export function radarPoints(intensity: Record<string, number>, r = 40, c = 50): string | null {
  const values = RADAR_KEYS.map((k) => (typeof intensity[k] === 'number' ? intensity[k] : 0))
  if (values.every((v) => v === 0)) return null
  return values
    .map((v, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3
      const d = (r * v) / 5
      return `${(c + d * Math.cos(a)).toFixed(1)},${(c + d * Math.sin(a)).toFixed(1)}`
    })
    .join(' ')
}

import type { Cafe } from '../record/types'
import type { MapPlace } from '../map/places'
import type { Country } from '../settings/api'

/** 가 보고 싶은 카페의 지역 탭. 늘 보이는 지역이고, 일본의 다른 도시는 모두 '일본 소도시'에 넣습니다 */
const KR_REGIONS: [string, RegExp][] = [
  ['서울', /^서울/],
  ['부산', /^부산/],
  ['제주도', /^(제주|서귀포)/],
  ['경기도', /^(경기|인천)/],
  ['강원도', /^강원/],
  ['충청도', /^(충북|충남|충청|대전|세종)/],
  ['전라도', /^(전북|전남|전라|광주)/],
  ['경상도', /^(경북|경남|경상|대구|울산)/],
]
/** 서울의 25개 구 (가나다순) */
export const SEOUL_GU = [
  '강남구',
  '강동구',
  '강북구',
  '강서구',
  '관악구',
  '광진구',
  '구로구',
  '금천구',
  '노원구',
  '도봉구',
  '동대문구',
  '동작구',
  '마포구',
  '서대문구',
  '서초구',
  '성동구',
  '성북구',
  '송파구',
  '양천구',
  '영등포구',
  '용산구',
  '은평구',
  '종로구',
  '중구',
  '중랑구',
]
const JP_SMALL = '일본 소도시'
const JP_REGIONS = [
  '도쿄',
  '요코하마',
  '오사카',
  '교토',
  '고베',
  '후쿠오카',
  '나고야',
  '삿포로',
  JP_SMALL,
]
const OTHER = '그 밖의 지역'

type Place = Pick<Cafe, 'country' | 'city' | 'district' | 'address'>

/** 한국은 주소의 시·도로, 일본은 도시로 나눕니다 */
export function regionOf({ country, city, address }: Place): string {
  if (country === 'JP') return city ? (JP_REGIONS.includes(city) ? city : JP_SMALL) : OTHER
  const from = address?.trim() || city || ''
  return KR_REGIONS.find(([, pattern]) => pattern.test(from))?.[0] ?? OTHER
}

/** 그 나라의 지역 탭과 담은 매장 수 */
export function regionTabs(wishes: MapPlace[], country: Country) {
  const mine = wishes.filter((p) => p.cafe.country === country).map((p) => regionOf(p.cafe))
  const fixed = country === 'KR' ? KR_REGIONS.map(([label]) => label) : JP_REGIONS
  // 도시를 알 수 없는 매장이 있을 때만 '그 밖의 지역'이 붙습니다
  return [...fixed, ...(mine.includes(OTHER) ? [OTHER] : [])].map((label) => ({
    label,
    count: mine.filter((r) => r === label).length,
  }))
}

/** 한국 주소의 구: "서울 영등포구 …", "경기 성남시 분당구 …". 구가 없는 곳은 undefined */
export function guOf({ country, address }: Pick<Place, 'country' | 'address'>): string | undefined {
  if (country !== 'KR') return undefined
  return address
    ?.trim()
    .split(/\s+/)
    .slice(1, 3)
    .find((t) => /.구$/.test(t))
}

/** "서울 영등포구 문래동": 주소의 동 이름이 저장한 동네("문래")와 같은 곳이면 온전한 이름으로 적습니다 */
export function wishArea({ country, city, district, address }: Place): string {
  const dong =
    country === 'KR'
      ? address
          ?.split(/\s+/)
          .slice(1)
          .find((t) => /(동|읍|면|\d가)$/.test(t))
          ?.replace(/\d+가$/, '')
      : undefined
  // 직접 고친 동네 이름은 그대로 둡니다
  const area = dong && (!district || dong.startsWith(district)) ? dong : district
  const gu = guOf({ country, address })
  return [city, gu && area?.startsWith(gu) ? null : gu, area].filter(Boolean).join(' ')
}

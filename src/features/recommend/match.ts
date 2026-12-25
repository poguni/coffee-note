import { JP_CITIES } from '../../content/cities'
import {
  type GooglePlaceResult,
  parseJapaneseComponents,
  type PlaceResult,
  searchPlaces,
} from '../../lib/places'
import type { CafeChoice } from '../record/types'
import type { CafeIdea, IdeaResult } from './ideas'

type Asked = Pick<IdeaResult, 'country' | 'city'>

const plain = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

/** "서울특별시 성수동2가" → ["서울", "성수"]. 떼면 한 글자가 되는 이름(대구, 안동, 중구)은 그대로 둡니다 */
const areaWords = (s: string) =>
  s
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => {
      const short = w
        .replace(/\d+가$/, '')
        .replace(/(특별자치시|특별자치도|특별시|광역시|시|도|군|구|동)$/, '')
      return short.length >= 2 ? short : w
    })
    .filter(Boolean)

const cityOf = (p: GooglePlaceResult) => parseJapaneseComponents(p.components).city

/**
 * 이름이 같은 다른 지역 매장을 거릅니다. 지역을 알 수 없으면 아니라고 봅니다.
 * 한국은 동네까지 주소에 있어야 하고, 일본은 주소가 일본어라 도시만 견줍니다.
 */
function inArea(place: PlaceResult, idea: CafeIdea, asked: Asked): boolean {
  if (place.provider === 'google') {
    const text = `${asked.city} ${idea.area ?? ''}`
    const city = cityOf(place)
    return Object.values(JP_CITIES).some(([ko]) => ko === city && text.includes(ko))
  }
  const words = [...areaWords(asked.city), ...areaWords(idea.area ?? '')]
  const spot = words.pop()
  const address = `${place.address} ${place.roadAddress ?? ''}`
  const has = (w: string) => address.includes(w)
  return spot !== undefined && has(spot) && (words.length === 0 || words.some(has))
}

/**
 * 검색 결과에서 추천과 같은 카페 고르기. 이름이 똑같은 곳이 하나면 그곳,
 * 없으면 (한국만) 추천 이름 뒤에 띄어 쓴 지점 이름(본점, ○○점) 하나만 붙은 곳이 하나일 때 고릅니다.
 * 다른 매장을 담지 않도록 조금이라도 헷갈리면 null (직접 고르게).
 */
export function matchPlace(
  idea: CafeIdea,
  asked: Asked,
  places: PlaceResult[],
): PlaceResult | null {
  const name = plain(idea.name)
  if (!name) return null
  const near = places.filter((p) => p.isCafe && inArea(p, idea, asked))
  const same = near.filter((p) => plain(p.name) === name)
  if (same.length > 0) return same.length === 1 ? same[0] : null
  const branches = near.filter((p) => {
    // 일본은 동네를 견줄 수 없어 다른 지점일 수 있으므로 직접 고르게 합니다
    const branch = p.provider === 'kakao' && /^(.+)\s\S*점$/.exec(p.name.trim())
    return branch && plain(branch[1]) === name
  })
  return branches.length === 1 ? branches[0] : null
}

/** 추천 한 곳을 지도에서 찾습니다. 동네까지 넣은 검색어로 못 찾으면 이름만으로 한 번 더 */
export async function findIdea(idea: CafeIdea, asked: Asked): Promise<PlaceResult | null> {
  const found = matchPlace(idea, asked, await searchPlaces(asked.country, idea.query))
  if (found || idea.query === idea.name) return found
  return matchPlace(idea, asked, await searchPlaces(asked.country, idea.name))
}

/**
 * 저장할 값. 구글 매장의 이름·동네는 구글의 글자가 아니라 사용자가 보고 체크한 추천의 것을 씁니다
 * (구현 계획 M3-0: 구글 이름·주소는 그대로 저장하지 않음).
 */
export function ideaChoice(idea: CafeIdea, asked: Asked, place: PlaceResult): CafeChoice {
  if (place.provider === 'kakao') return { kind: 'place', place }
  const cities = [asked.city, cityOf(place), '일본']
  const district = (idea.area ?? '')
    .split(/\s+/)
    .filter((w) => !cities.includes(w) && !cities.includes(w.replace(/(시|도|부|현)$/, '')))
    .join(' ')
  return { kind: 'google', place, name: idea.name, alias: idea.nameKo, district: district || null }
}

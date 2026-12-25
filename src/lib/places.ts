import { cityEn, JP_CITIES } from '../content/cities'
import { supabase } from './supabase'

/** 장소 검색 결과 (Edge Function cn-place-search가 돌려주는 모양) */
export interface KakaoPlaceResult {
  provider: 'kakao'
  placeId: string
  name: string
  address: string
  roadAddress: string | null
  lat: number
  lng: number
  category: string
  isCafe: boolean
  url: string
}

/** 구글 주소 구성 요소 (일본어) */
export interface AddressComponent {
  text: string
  types: string[]
}

/**
 * 구글 장소 검색 결과 (일본). 이름·주소는 화면에 보여 주기만 하고 그대로 저장하지 않습니다
 * (구현 계획 M3-0: 이름은 사용자가 확인한 값, 주소는 볼 때 조회, 좌표는 30일만 보관).
 */
export interface GooglePlaceResult {
  provider: 'google'
  placeId: string
  name: string
  address: string
  roadAddress: null
  lat: number
  lng: number
  category: string
  isCafe: boolean
  components: AddressComponent[]
}

export type PlaceResult = KakaoPlaceResult | GooglePlaceResult

/** 앱에서 매장으로 저장할 위치 정보 */
export interface CafeLocation {
  city: string | null
  district: string | null
  city_en: string | null
}

const METRO: Record<string, string> = {
  서울: '서울',
  서울특별시: '서울',
  부산: '부산',
  부산광역시: '부산',
  대구: '대구',
  대구광역시: '대구',
  인천: '인천',
  인천광역시: '인천',
  광주: '광주',
  광주광역시: '광주',
  대전: '대전',
  대전광역시: '대전',
  울산: '울산',
  울산광역시: '울산',
  세종: '세종',
  세종특별자치시: '세종',
}

/**
 * 한국 지번 주소에서 도시와 동네를 뽑습니다 (카드의 "서울 성수", 노선 표기용).
 * - 특별·광역시는 그 이름(서울), 도는 둘째 칸의 시·군 이름에서 '시'·'군'을 뺀 것(수원, 양평)
 * - 동네는 동·읍·면·가로 끝나는 첫 칸에서 번호와 '가'·'동'을 뺀 것(성수동2가 → 성수, 애월읍 그대로)
 */
export function parseKoreanAddress(address: string): CafeLocation {
  const tokens = address.trim().split(/\s+/)
  if (tokens.length === 0 || !tokens[0]) return { city: null, district: null, city_en: null }
  let city: string | null = METRO[tokens[0]] ?? null
  if (!city && tokens[1]) city = tokens[1].replace(/(시|군)$/, '') || tokens[1]
  const raw = tokens.slice(1).find((t) => /(동|읍|면|\d*가)$/.test(t) && !/(시|군|구)$/.test(t))
  let district: string | null = null
  if (raw) {
    district = raw.replace(/\d*가$/, '')
    const noDong = district.replace(/\d*동$/, '')
    if (noDong.length >= 2) district = noDong
  }
  return { city, district, city_en: cityEn(city) }
}

/**
 * 일본 주소 구성 요소에서 도시와 동네를 뽑습니다 (카드의 "교토 祇園", 노선 표기 "KYOTO").
 * 동네는 확인 화면에 먼저 채워 두는 값이고, 저장하는 것은 사용자가 확인·고친 값입니다.
 * - 도쿄 23구는 도시가 東京都(도쿄), 동네는 구 이름에서 '区'를 뺀 것(渋谷区 → 渋谷)
 * - 그 밖에는 시(locality)가 도시, 동네는 가장 작은 동네 이름(sublocality)
 */
export function parseJapaneseComponents(components: AddressComponent[]): CafeLocation {
  const find = (type: string) => components.find((c) => c.types.includes(type))?.text ?? null
  const pref = find('administrative_area_level_1')
  const locality = find('locality')
  let cityKey: string | null
  let district: string | null
  if (pref === '東京都' && locality?.endsWith('区')) {
    cityKey = pref
    district = locality.replace(/区$/, '')
  } else {
    cityKey = locality ?? pref
    district = find('sublocality_level_2') ?? find('sublocality_level_1')
  }
  if (!cityKey) return { city: null, district: null, city_en: null }
  const known = JP_CITIES[cityKey]
  const short = (name: string) => name.replace(/(市|都)$/, '') || name
  return {
    city: known ? known[0] : short(cityKey),
    district: district ? district.slice(0, 50) : null,
    city_en: known ? known[1] : null,
  }
}

/** 가나·한자가 들어 있으면 일본어로 읽게 합니다 (사용자가 한글로 고친 이름은 그대로) */
export function jaLang(text: string | null | undefined): 'ja' | undefined {
  return text && /[\u3040-\u30ff\u3400-\u9fff]/.test(text) ? 'ja' : undefined
}

/** Edge Function 오류를 화면 문장으로 */
export class PlaceSearchError extends Error {}

async function callPlaceSearch<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('cn-place-search', { body })
  if (error || !data) {
    throw new PlaceSearchError(
      '매장을 찾지 못했어요. 인터넷 연결을 확인하거나 지도에서 직접 위치를 지정해 주세요.',
    )
  }
  return data
}

export async function searchPlaces(country: 'KR' | 'JP', query: string): Promise<PlaceResult[]> {
  const data = await callPlaceSearch<{ results: PlaceResult[] }>({
    action: 'search',
    country,
    query,
  })
  return data.results
}

/** 그 자리 근처(300m)의 카페, 가까운 순 (PRD P-05). 좌표는 10m쯤으로 어림해 보냅니다 */
export async function nearbyCafes(
  country: 'KR' | 'JP',
  { lat, lng }: { lat: number; lng: number },
): Promise<PlaceResult[]> {
  const data = await callPlaceSearch<{ results: PlaceResult[] }>({
    action: 'nearby',
    country,
    lat: Number(lat.toFixed(4)),
    lng: Number(lng.toFixed(4)),
  })
  return data.results
}

/** 구글 장소의 지금 좌표·주소 (좌표 30일 갱신, 주소 표시). 장소가 없어졌으면 null */
export interface GooglePlaceDetails {
  lat: number
  lng: number
  address: string | null
  components: AddressComponent[]
}

export async function googlePlaceDetails(placeId: string): Promise<GooglePlaceDetails | null> {
  const data = await callPlaceSearch<{ place: GooglePlaceDetails | null }>({
    action: 'details',
    placeId,
  })
  return data.place
}

export interface ReverseAddress {
  address: string | null
  roadAddress: string | null
  buildingName: string | null
}

export async function reverseGeocode(lat: number, lng: number): Promise<ReverseAddress | null> {
  const data = await callPlaceSearch<{ address: ReverseAddress | null }>({
    action: 'reverse',
    lat,
    lng,
  })
  return data.address
}

/** 도로명 주소로 건물 이름 찾기 (매장을 저장할 때 한 번). 못 찾거나 실패하면 null */
export async function findBuildingName(roadAddress: string | null): Promise<string | null> {
  if (!roadAddress) return null
  try {
    const data = await callPlaceSearch<{ buildingName: string | null }>({
      action: 'building',
      query: roadAddress,
    })
    return data.buildingName
  } catch {
    return null // 건물 이름은 없어도 저장합니다
  }
}

/**
 * 화면에 보이는 매장 주소: 도로명 주소 + 건물 이름 (예: 서울 종로구 삼봉로 81 두산위브파빌리온).
 * 도로명 주소가 없으면 지번 주소. 층·호수는 카카오 API가 주지 않습니다.
 */
export function cafeAddress(cafe: {
  road_address?: string | null
  building_name?: string | null
  address?: string | null
}): string | null {
  const base = cafe.road_address || cafe.address
  if (!base) return null
  return cafe.building_name && cafe.road_address ? `${base} ${cafe.building_name}` : base
}

/** 지도 앱에서 열기 (PRD M-07): 카카오 장소 페이지, 직접 지정한 곳은 좌표로 */
export function kakaoMapUrl(cafe: {
  provider: string
  provider_place_id: string | null
  name: string
  lat: number | null
  lng: number | null
}): string {
  if (cafe.provider === 'kakao' && cafe.provider_place_id)
    return `https://place.map.kakao.com/${encodeURIComponent(cafe.provider_place_id)}`
  const name = encodeURIComponent(cafe.name.replace(/[,/]/g, ' '))
  if (cafe.lat === null || cafe.lng === null) return `https://map.kakao.com/link/search/${name}`
  return `https://map.kakao.com/link/map/${name},${cafe.lat},${cafe.lng}`
}

/** 구글 지도에서 열기 (PRD M-07): 장소 ID가 있으면 그 장소, 없으면 좌표, 좌표도 없으면 이름으로 찾기 */
export function googleMapUrl(cafe: {
  provider: string
  provider_place_id: string | null
  name: string
  lat: number | null
  lng: number | null
}): string {
  const base = 'https://www.google.com/maps/search/?api=1'
  if (cafe.provider === 'google' && cafe.provider_place_id)
    return `${base}&query=${encodeURIComponent(cafe.name)}&query_place_id=${encodeURIComponent(cafe.provider_place_id)}`
  if (cafe.lat === null || cafe.lng === null)
    return `${base}&query=${encodeURIComponent(cafe.name)}`
  return `${base}&query=${cafe.lat},${cafe.lng}`
}

/** 지도 앱 링크: 한국 매장은 카카오맵, 일본(구글) 매장은 구글 지도 (구현 계획 4.6) */
export function mapAppLink(cafe: {
  country: string
  provider: string
  provider_place_id: string | null
  name: string
  lat: number | null
  lng: number | null
}): { href: string; label: string } {
  if (cafe.country === 'KR' && cafe.provider !== 'google')
    return { href: kakaoMapUrl(cafe), label: '카카오맵에서 열기' }
  return { href: googleMapUrl(cafe), label: '구글 지도에서 열기' }
}

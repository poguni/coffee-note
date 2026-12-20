import { cityEn } from '../content/cities'
import { supabase } from './supabase'

/** 장소 검색 결과 (Edge Function cn-place-search가 돌려주는 모양) */
export interface PlaceResult {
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

export async function searchPlaces(country: 'KR', query: string): Promise<PlaceResult[]> {
  const data = await callPlaceSearch<{ results: PlaceResult[] }>({
    action: 'search',
    country,
    query,
  })
  return data.results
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
  lat: number
  lng: number
}): string {
  if (cafe.provider === 'kakao' && cafe.provider_place_id)
    return `https://place.map.kakao.com/${encodeURIComponent(cafe.provider_place_id)}`
  const name = encodeURIComponent(cafe.name.replace(/[,/]/g, ' '))
  return `https://map.kakao.com/link/map/${name},${cafe.lat},${cafe.lng}`
}

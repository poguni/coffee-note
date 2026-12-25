import { queryOptions, useQuery } from '@tanstack/react-query'
import { scoresForType } from '../../content/evalItems'
import {
  type AddressComponent,
  findBuildingName,
  googlePlaceDetails,
  parseJapaneseComponents,
  parseKoreanAddress,
} from '../../lib/places'
import type { TablesInsert } from '../../lib/database.types'
import { photoPaths } from '../../lib/photo'
import { fromStored, toStored, type Stars } from '../../lib/score'
import { supabase } from '../../lib/supabase'
import type {
  Bean,
  Cafe,
  CafeChoice,
  DrinkRecord,
  Photo,
  PhotoDraft,
  RecordInput,
  VisitRating,
} from './types'

export const BUCKET = 'cn-photos'

export const CAFE_COLUMNS =
  'id, name, name_alias, country, city, district, city_en, address, road_address, building_name, provider, provider_place_id, coords_fetched_at, lat, lng, tags'
export const PHOTO_COLUMNS = 'id, kind, drink_id, storage_path, thumb_path, is_cover, sort_order'
export const BEAN_COLUMNS =
  'id, name, roaster, origin_country, origin_region, varieties, process, roast_level, roaster_notes, is_blend'
export const DRINK_COLUMNS = `id, seq, name, drink_type, brew_method, temperature, size, price, currency, overall, reorder, note, flavor_tags, blind_tags, intensity, type_scores, qualities, created_at, bean:cn_beans(${BEAN_COLUMNS})`
export const VISIT_COLUMNS =
  'id, visited_at, is_detailed, rating_mood, rating_seat, rating_service, rating_value, revisit, memo'

export const recordKeys = {
  all: ['records'] as const,
  recent: (limit: number) => ['records', 'recent', limit] as const,
  /** 전체 기록 (검색·필터·매장 상세·요약) */
  every: ['records', 'all'] as const,
  drink: (id: string) => ['records', 'drink', id] as const,
  cafes: ['cafes', 'mine'] as const,
}

export type DrinkRow = {
  id: string
  seq: number
  name: string
  drink_type: string
  brew_method: string | null
  temperature: string | null
  size: string | null
  price: number | null
  currency: string | null
  overall: number
  reorder: string | null
  note: string | null
  flavor_tags: string[]
  blind_tags: string[] | null
  intensity: unknown
  type_scores: unknown
  qualities: string[] | null
  created_at: string
  bean: Bean | null
}
export type VisitRow = {
  id: string
  visited_at: string
  is_detailed: boolean
  rating_mood: number | null
  rating_seat: number | null
  rating_service: number | null
  rating_value: number | null
  revisit: string | null
  memo: string | null
  cafe: Cafe | null
  photos: Photo[]
  /** 같은 방문의 잔 (잔 수를 셀 때만) */
  drinks?: unknown[]
}

const YMN = ['yes', 'maybe', 'no'] as const
function yesMaybeNo(value: string | null): 'yes' | 'maybe' | 'no' | null {
  return (YMN as readonly (string | null)[]).includes(value) ? (value as 'yes') : null
}

/** jsonb 점수 → 1~5 숫자만 */
function scoresOf(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (e): e is [string, number] => typeof e[1] === 'number',
    ),
  )
}

const rating = (v: number | null): Stars => (v ? fromStored(v) : 0)

export function visitRating(visit: VisitRow): VisitRating {
  return {
    ratings: {
      rating_mood: rating(visit.rating_mood),
      rating_seat: rating(visit.rating_seat),
      rating_service: rating(visit.rating_service),
      rating_value: rating(visit.rating_value),
    },
    revisit: yesMaybeNo(visit.revisit),
    memo: visit.memo,
  }
}

export function sortPhotos(photos: Photo[]): Photo[] {
  return [...photos].sort(
    (a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order,
  )
}

/** 이 잔의 대표 사진: 이 잔의 음료 사진 → 방문 대표 사진 → 첫 사진 */
export function coverFor(drinkId: string, photos: Photo[]): Photo | null {
  return (
    photos.find((p) => p.drink_id === drinkId && p.kind === 'drink') ??
    photos.find((p) => p.is_cover) ??
    photos[0] ??
    null
  )
}

export function toDrinkRecord(drink: DrinkRow, visit: VisitRow): DrinkRecord {
  const photos = sortPhotos(visit.photos ?? [])
  return {
    id: drink.id,
    seq: drink.seq,
    name: drink.name,
    drinkType: drink.drink_type,
    brewMethod: drink.brew_method,
    temperature:
      drink.temperature === 'hot' || drink.temperature === 'ice' ? drink.temperature : null,
    stars: fromStored(drink.overall),
    note: drink.note,
    flavorTags: drink.flavor_tags ?? [],
    blindTags: drink.blind_tags ?? [],
    intensity: scoresOf(drink.intensity),
    typeScores: scoresOf(drink.type_scores),
    qualities: drink.qualities ?? [],
    reorder: yesMaybeNo(drink.reorder),
    size: drink.size ?? null,
    price: drink.price ?? null,
    currency: drink.currency ?? null,
    bean: drink.bean ?? null,
    visitId: visit.id,
    visitedAt: visit.visited_at,
    isDetailed: visit.is_detailed,
    visit: visitRating(visit),
    visitDrinkCount: Math.max(1, visit.drinks?.length ?? 1),
    cafe: { ...(visit.cafe as Cafe), tags: visit.cafe?.tags ?? [] },
    photos,
    cover: coverFor(drink.id, photos),
  }
}

/** Supabase가 한 번에 돌려주는 최대 행 수 (이보다 많으면 나눠 받음) */
const PAGE = 1000

/** 방문(최신순)과 그 잔·매장·사진을 읽어 잔마다 카드 하나로 펼칩니다. limit이 없으면 전부(1,000건씩 나눠 받음) */
async function fetchRecords(limit?: number): Promise<DrinkRecord[]> {
  const rows: (VisitRow & { drinks: DrinkRow[] })[] = []
  for (let from = 0; ; from += PAGE) {
    const page = await fetchVisitPage(from, limit ?? PAGE)
    rows.push(...page)
    if (limit || page.length < PAGE) break
  }
  return rows.flatMap((visit) =>
    [...visit.drinks]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((d) => toDrinkRecord(d, visit)),
  )
}

async function fetchVisitPage(from: number, size: number) {
  const { data, error } = await supabase
    .from('cn_visits')
    .select(
      `${VISIT_COLUMNS}, created_at, cafe:cn_cafes(${CAFE_COLUMNS}), photos:cn_photos(${PHOTO_COLUMNS}), drinks:cn_drinks(${DRINK_COLUMNS})`,
    )
    .order('visited_at', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, from + size - 1)
  if (error) throw error
  return (data ?? []) as unknown as (VisitRow & { drinks: DrinkRow[] })[]
}

/** 최근 기록 (방문일 최신순, 한 방문의 여러 잔은 각각 카드 하나) */
export function recentRecordsQuery(limit = 12) {
  return queryOptions({
    queryKey: recordKeys.recent(limit),
    queryFn: () => fetchRecords(limit),
  })
}

/**
 * 모든 기록. 혼자 쓰는 기록장이라 한 번에 받아 기기에서 찾고 거릅니다
 * (한국어·일본어 검색, 향미·산지 필터를 서버 검색 없이 바로 쓰기 위해, 구현 계획 M4).
 */
export function useAllRecords() {
  return useQuery({ queryKey: recordKeys.every, queryFn: () => fetchRecords() })
}

export function useRecentRecords(limit = 12) {
  return useQuery(recentRecordsQuery(limit))
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function useDrink(id: string | undefined) {
  return useQuery({
    queryKey: recordKeys.drink(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<DrinkRecord | null> => {
      // 주소의 id가 uuid 형식이 아니면 서버에 묻지 않고 "찾지 못함"
      if (!UUID.test(id!)) return null
      const { data, error } = await supabase
        .from('cn_drinks')
        .select(
          `${DRINK_COLUMNS}, visit:cn_visits(${VISIT_COLUMNS}, cafe:cn_cafes(${CAFE_COLUMNS}), photos:cn_photos(${PHOTO_COLUMNS}), drinks:cn_drinks(id))`,
        )
        .eq('id', id!)
        .maybeSingle()
      if (error) throw error
      if (!data) return null
      const row = data as unknown as DrinkRow & { visit: VisitRow }
      return toDrinkRecord(row, row.visit)
    },
  })
}

/** 내가 저장한 매장 (최근에 고친 순). 매장 찾기에서 검색 전에 먼저 보여 줍니다 */
export function useMyCafes(enabled = true) {
  return useQuery({
    queryKey: recordKeys.cafes,
    enabled,
    queryFn: async (): Promise<Cafe[]> => {
      const { data, error } = await supabase
        .from('cn_cafes')
        .select(CAFE_COLUMNS)
        .order('updated_at', { ascending: false })
        .limit(20)
      if (error) throw error
      return (data ?? []) as Cafe[]
    },
  })
}

/** 그 자리 300m 남짓 안의 내 매장 (P-05). 최근 20곳만 받는 useMyCafes에 없는 오래된 매장도 찾습니다 */
export function useMyCafesNear(at: { lat: number; lng: number } | null) {
  return useQuery({
    queryKey: [...recordKeys.cafes, 'near', at?.lat, at?.lng],
    enabled: at !== null,
    networkMode: 'always',
    retry: false,
    queryFn: async (): Promise<Cafe[]> => {
      const { lat, lng } = at!
      const { data, error } = await supabase
        .from('cn_cafes')
        .select(CAFE_COLUMNS)
        .gte('lat', lat - 0.003)
        .lte('lat', lat + 0.003)
        .gte('lng', lng - 0.0045)
        .lte('lng', lng + 0.0045)
      if (error) throw error
      return (data ?? []) as Cafe[]
    },
  })
}

/**
 * 구글 매장의 주소: 저장하지 않으므로(구현 계획 M3-0) 볼 때 장소 ID로 조회합니다.
 * 이 기기 메모리에만 잠시 두고(1시간), 실패하면 주소 없이 보여 줍니다.
 */
export function useGooglePlaceAddress(cafe: Pick<Cafe, 'provider' | 'provider_place_id'>) {
  const placeId = cafe.provider === 'google' ? cafe.provider_place_id : null
  return useQuery({
    queryKey: ['place-details', placeId],
    enabled: Boolean(placeId),
    staleTime: 60 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: false,
    queryFn: async () => (await googlePlaceDetails(placeId!))?.address ?? null,
  })
}

/**
 * 같은 장소 ID로 저장해 둔 매장. 매장 찾기에서 구글 결과를 누르면 먼저 찾아,
 * 있으면 확인 화면 없이 그 매장을 고릅니다 (내가 고친 이름·별칭·동네를 덮어쓰지 않게)
 */
export async function findSavedCafe(provider: string, placeId: string): Promise<Cafe | null> {
  const { data, error } = await supabase
    .from('cn_cafes')
    .select(CAFE_COLUMNS)
    .eq('provider', provider)
    .eq('provider_place_id', placeId)
    .maybeSingle()
  if (error) throw error
  return data ? ({ ...data, tags: data.tags ?? [] } as Cafe) : null
}

/** 매장 하나. 없거나 id 형식이 아니면 null */
export async function fetchCafe(id: string): Promise<Cafe | null> {
  if (!UUID.test(id)) return null
  const { data, error } = await supabase
    .from('cn_cafes')
    .select(CAFE_COLUMNS)
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data ? ({ ...data, tags: data.tags ?? [] } as Cafe) : null
}

/** 매장 하나 (새 기록을 그 매장으로 시작할 때) */
export function useCafe(id: string | null) {
  return useQuery({
    queryKey: ['cafes', 'one', id],
    enabled: Boolean(id),
    // 매장을 빼거나 고친 뒤에 열 수 있으므로 남겨 두지 않고 열 때마다 새로 읽습니다
    gcTime: 0,
    queryFn: () => fetchCafe(id!),
  })
}

/** 사진 보기 주소 (비공개 버킷이라 서명된 주소, 1시간) */
export function useSignedUrls(paths: string[]) {
  const sorted = [...new Set(paths)].sort()
  return useQuery({
    queryKey: ['signed', ...sorted],
    enabled: sorted.length > 0,
    staleTime: 50 * 60 * 1000,
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(sorted, 3600)
      if (error) throw error
      const urls: Record<string, string> = {}
      for (const item of data ?? [])
        if (item.path && item.signedUrl) urls[item.path] = item.signedUrl
      return urls
    },
  })
}

/** 올린 사진 파일 받기 */
export async function downloadPhoto(path: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(BUCKET).download(path)
  if (error) throw error
  return data
}

/** 기록 카드의 대표 사진 주소 (작은 그림, 목록 하나에 한 번에 받음): 작은 그림 경로 → 주소 */
export function useCoverUrls(records: DrinkRecord[]): Record<string, string> {
  return useSignedUrls(records.flatMap((r) => (r.cover ? [r.cover.thumb_path] : []))).data ?? {}
}

// ───────── 저장 ─────────

/** 구글 매장의 도시(카드 표기용). 동네는 사용자가 확인한 값을 따로 씁니다 */
function googleCity(components: AddressComponent[]) {
  const { city, city_en } = parseJapaneseComponents(components)
  return { city, city_en }
}

/** 고른 매장의 id. 같은 장소 ID로 저장한 매장이 있으면 다시 씁니다. created는 이번에 새로 만들었는지 */
export async function resolveCafe(choice: CafeChoice): Promise<{ id: string; created: boolean }> {
  if (choice.kind === 'existing') return { id: choice.cafe.id, created: false }

  if (choice.kind === 'place' || choice.kind === 'google') {
    const p = choice.place
    const findSaved = async () => {
      const found = await supabase
        .from('cn_cafes')
        .select('id')
        .eq('provider', p.provider)
        .eq('provider_place_id', p.placeId)
        .maybeSingle()
      if (found.error) throw found.error
      return found.data
    }
    const saved = await findSaved()
    if (saved) return { id: saved.id, created: false }
    // 구글 매장은 이름을 사용자가 확인한 값으로, 주소는 저장하지 않고, 좌표는 받은 시각과 함께 저장합니다 (M3-0)
    const values: TablesInsert<'cn_cafes'> =
      choice.kind === 'google'
        ? {
            name: choice.name.trim(),
            name_alias: choice.alias?.trim() || null,
            country: 'JP',
            lat: p.lat,
            lng: p.lng,
            coords_fetched_at: new Date().toISOString(),
            provider: 'google',
            provider_place_id: p.placeId,
            ...googleCity(choice.place.components),
            district: choice.district,
          }
        : {
            name: choice.place.name,
            country: 'KR',
            address: choice.place.address,
            road_address: choice.place.roadAddress,
            building_name: await findBuildingName(choice.place.roadAddress),
            lat: p.lat,
            lng: p.lng,
            provider: 'kakao',
            provider_place_id: p.placeId,
            ...parseKoreanAddress(choice.place.address),
          }
    const { data, error } = await supabase.from('cn_cafes').insert(values).select('id').single()
    if (error) {
      // 그 사이 다른 기기에서 같은 장소를 저장했으면(유일 인덱스 23505) 그 매장을 씁니다
      if (error.code === '23505') {
        const again = await findSaved()
        if (again) return { id: again.id, created: false }
      }
      throw error
    }
    return { id: data.id, created: true }
  }

  const values: TablesInsert<'cn_cafes'> =
    choice.country === 'JP'
      ? {
          name: choice.name.trim(),
          name_alias: choice.alias,
          country: 'JP',
          district: choice.district,
          lat: choice.lat,
          lng: choice.lng,
          provider: 'manual',
        }
      : {
          name: choice.name.trim(),
          country: 'KR',
          address: choice.address,
          road_address: choice.roadAddress,
          building_name: choice.buildingName,
          lat: choice.lat,
          lng: choice.lng,
          provider: 'manual',
          ...(choice.address ? parseKoreanAddress(choice.address) : {}),
        }
  const { data, error } = await supabase.from('cn_cafes').insert(values).select('id').single()
  if (error) throw error
  return { id: data.id, created: true }
}

/** 새 사진을 올려 행까지 만든 뒤 알려 줍니다 (폼이 그 사진을 '이미 올린 사진'으로 바꿔, 다시 저장할 때 중복으로 올리지 않게) */
export type PhotoSaved = (key: string, photo: Photo) => void

/**
 * 새 사진을 한 장씩 "파일 2개 올리기 → 행 만들기" 한 묶음으로 저장합니다.
 * 한 장이 실패하면 그 사진의 파일만 지우고 멈춥니다. 앞에서 성공한 사진은 그대로 둡니다.
 */
/** 음료 사진이 연결될 잔의 id (음료 사진이 아니면 null) */
export type DrinkIdOf = (draft: PhotoDraft) => string | null

async function uploadNewPhotos(
  userId: string,
  visitId: string,
  drafts: PhotoDraft[],
  drinkIdOf: DrinkIdOf,
  onSaved?: PhotoSaved,
) {
  for (const [index, draft] of drafts.entries()) {
    if (!draft.prepared) continue
    const { full, thumb, ext, width, height, exif } = draft.prepared
    const paths = photoPaths(userId, visitId, crypto.randomUUID(), ext)
    const type = ext === 'webp' ? 'image/webp' : 'image/jpeg'
    const uploaded: string[] = []
    try {
      for (const [path, blob] of [
        [paths.full, full],
        [paths.thumb, thumb],
      ] as const) {
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(path, blob, { contentType: type })
        if (error) throw error
        uploaded.push(path)
      }
      const { data, error } = await supabase
        .from('cn_photos')
        .insert({
          visit_id: visitId,
          drink_id: drinkIdOf(draft),
          kind: draft.kind,
          storage_path: paths.full,
          thumb_path: paths.thumb,
          width,
          height,
          // 원본 사진의 EXIF (줄인 파일에는 남지 않으므로 행에 저장)
          exif: exif.exif,
          taken_at: exif.taken_at,
          lat: exif.lat,
          lng: exif.lng,
          is_cover: index === 0,
          sort_order: index,
        })
        .select(PHOTO_COLUMNS)
        .single()
      if (error) throw error
      onSaved?.(draft.key, data as Photo)
    } catch (e) {
      if (uploaded.length) await supabase.storage.from(BUCKET).remove(uploaded)
      throw e
    }
  }
}

function drinkValues(input: RecordInput) {
  return {
    name: input.name.trim(),
    drink_type: input.drinkType,
    brew_method: input.brewMethod,
    temperature: input.temperature,
    overall: toStored(input.stars),
    note: input.note.trim() || null,
  }
}

/**
 * 빠른 기록 저장 (구현 계획 4.5): 매장 → 방문 → 음료 → 사진.
 * 중간에 실패하면 올린 파일과 만든 행을 지워 반쯤 저장된 기록이 남지 않게 하고, 오류를 그대로 던집니다.
 * 앞에서 올린 사진도 되돌리므로 폼에는 '올린 사진'으로 알리지 않습니다 (다시 저장할 때 모두 새로 올림).
 */
export async function createRecord(
  userId: string,
  input: RecordInput,
): Promise<{ drinkId: string; visitId: string }> {
  const saved: Photo[] = []
  let cafe: { id: string; created: boolean } | null = null
  let visitId: string | null = null
  try {
    cafe = await resolveCafe(input.cafe)
    const visit = await supabase
      .from('cn_visits')
      .insert({ cafe_id: cafe.id, visited_at: input.visitedAt })
      .select('id')
      .single()
    if (visit.error) throw visit.error
    visitId = visit.data.id
    const drink = await supabase
      .from('cn_drinks')
      .insert({ visit_id: visitId, ...drinkValues(input) })
      .select('id')
      .single()
    if (drink.error) throw drink.error
    const drinkId = drink.data.id
    await uploadNewPhotos(
      userId,
      visitId,
      input.photos,
      (d) => (d.kind === 'drink' ? drinkId : null),
      (_key, photo) => saved.push(photo),
    )
    return { drinkId: drink.data.id, visitId }
  } catch (e) {
    // 앞에서 성공한 사진의 파일도 지웁니다 (행은 방문을 지울 때 함께 지워짐)
    if (saved.length)
      await supabase.storage
        .from(BUCKET)
        .remove(saved.flatMap((p) => [p.storage_path, p.thumb_path]))
    if (visitId) await supabase.from('cn_visits').delete().eq('id', visitId)
    if (cafe?.created) await supabase.from('cn_cafes').delete().eq('id', cafe.id)
    throw e
  }
}

/** 기록 고치기: 매장·방문일·음료 값, 사진(빼기 → 순서·종류 바꾸기 → 새로 올리기) */
export async function updateRecord(
  userId: string,
  original: DrinkRecord,
  input: RecordInput,
  onPhotoSaved?: PhotoSaved,
): Promise<void> {
  let cafeId = original.cafe.id
  if (input.cafe.kind !== 'existing' || input.cafe.cafe.id !== original.cafe.id) {
    cafeId = (await resolveCafe(input.cafe)).id
  }
  const visit = await supabase
    .from('cn_visits')
    .update({ cafe_id: cafeId, visited_at: input.visitedAt })
    .eq('id', original.visitId)
  if (visit.error) throw visit.error
  // 음료 유형을 바꿨으면 새 유형에 없는 평가 값(강도·질 체크·유형별 항목)을 함께 지웁니다
  const typeChanged = input.drinkType !== original.drinkType
  const drink = await supabase
    .from('cn_drinks')
    .update({
      ...drinkValues(input),
      ...(typeChanged
        ? scoresForType(
            input.drinkType,
            original.intensity,
            original.typeScores,
            original.qualities,
          )
        : {}),
    })
    .eq('id', original.id)
  if (drink.error) throw drink.error

  // 같은 방문의 다른 잔에 연결된 음료 사진은 그 연결을 지킵니다
  const drinkIdOf: DrinkIdOf = (d) =>
    d.kind !== 'drink'
      ? null
      : d.existing?.drink_id && d.existing.drink_id !== original.id
        ? d.existing.drink_id
        : original.id
  await syncPhotos(userId, original.visitId, original.photos, input.photos, drinkIdOf, onPhotoSaved)
}

/**
 * 방문의 사진 맞추기: 뺀 사진 지우기 → 남은 사진의 대표·순서·종류·연결 잔 → 새 사진 올리기.
 * 빠른 기록 고치기와 자세한 기록이 함께 씁니다.
 */
export async function syncPhotos(
  userId: string,
  visitId: string,
  originalPhotos: Photo[],
  drafts: PhotoDraft[],
  drinkIdOf: DrinkIdOf,
  onPhotoSaved?: PhotoSaved,
) {
  // 뺀 사진: 행을 지운 뒤 파일을 지웁니다 (파일 삭제가 실패해도 화면에는 보이지 않음)
  const keptIds = new Set(drafts.flatMap((p) => (p.existing ? [p.existing.id] : [])))
  const removed = originalPhotos.filter((p) => !keptIds.has(p.id))
  if (removed.length) {
    const del = await supabase
      .from('cn_photos')
      .delete()
      .in(
        'id',
        removed.map((p) => p.id),
      )
    if (del.error) throw del.error
    await supabase.storage
      .from(BUCKET)
      .remove(removed.flatMap((p) => [p.storage_path, p.thumb_path]))
  }

  // 남은 사진의 대표·순서·종류: 대표를 먼저 모두 끈 뒤(방문당 대표 1장 제약) 다시 매깁니다
  const clear = await supabase.from('cn_photos').update({ is_cover: false }).eq('visit_id', visitId)
  if (clear.error) throw clear.error
  for (const [index, draft] of drafts.entries()) {
    if (!draft.existing) continue
    const { error } = await supabase
      .from('cn_photos')
      .update({
        kind: draft.kind,
        drink_id: drinkIdOf(draft),
        sort_order: index,
        is_cover: index === 0,
      })
      .eq('id', draft.existing.id)
    if (error) throw error
  }
  await uploadNewPhotos(userId, visitId, drafts, drinkIdOf, onPhotoSaved)
}

/** 이제 어느 잔도 쓰지 않는 원두만 지웁니다 (한 원두를 여러 잔이 함께 쓸 수 있음, PRD R-07) */
export async function deleteUnusedBeans(ids: string[]): Promise<void> {
  if (!ids.length) return
  const { data, error } = await supabase.from('cn_drinks').select('bean_id').in('bean_id', ids)
  if (error) throw error
  const used = new Set(data.map((d) => d.bean_id))
  const unused = ids.filter((id) => !used.has(id))
  if (!unused.length) return
  const del = await supabase.from('cn_beans').delete().in('id', unused)
  if (del.error) throw del.error
}

/** 기록을 지운 뒤의 원두 정리. 실패해도 화면에는 보이지 않으므로 기록만 남깁니다 */
async function cleanUpBeans(ids: string[]) {
  try {
    await deleteUnusedBeans(ids)
  } catch (e) {
    console.warn('원두 정보를 지우지 못했어요', e)
  }
}

/** 기록 지우기: 방문의 마지막 잔이면 방문째 지우고 사진 파일을 지웁니다. 다른 잔이 쓰지 않는 원두는 지우고 매장은 남깁니다 */
export async function deleteRecord(record: DrinkRecord): Promise<void> {
  const { data: drinks, error } = await supabase
    .from('cn_drinks')
    .select('id, bean_id')
    .eq('visit_id', record.visitId)
  if (error) throw error
  if ((drinks ?? []).length > 1) {
    const del = await supabase.from('cn_drinks').delete().eq('id', record.id)
    if (del.error) throw del.error
    await cleanUpBeans(record.bean ? [record.bean.id] : [])
    return
  }
  const beans = (drinks ?? []).flatMap((d) => (d.bean_id ? [d.bean_id] : []))
  // 행을 먼저 지웁니다. 파일 삭제가 실패해도 화면에는 깨진 기록이 남지 않고, 보이지 않는 파일만 남습니다
  const del = await supabase.from('cn_visits').delete().eq('id', record.visitId)
  if (del.error) throw del.error
  await cleanUpBeans(beans)
  const files = record.photos.flatMap((p) => [p.storage_path, p.thumb_path])
  if (files.length) {
    const rm = await supabase.storage.from(BUCKET).remove(files)
    if (rm.error) console.warn('사진 파일을 지우지 못했어요', rm.error)
  }
}

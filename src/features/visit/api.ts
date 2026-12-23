import { useQuery } from '@tanstack/react-query'
import type { DrinkType } from '../../content/drinks'
import { scoresForType } from '../../content/evalItems'
import { CAFE_RATINGS, currencyFor, type CafeRatingKey } from '../../content/options'
import { toStored, type Stars } from '../../lib/score'
import { supabase } from '../../lib/supabase'
import {
  CAFE_COLUMNS,
  DRINK_COLUMNS,
  PHOTO_COLUMNS,
  UUID,
  VISIT_COLUMNS,
  deleteUnusedBeans,
  sortPhotos,
  syncPhotos,
  toDrinkRecord,
  visitRating,
  type DrinkIdOf,
  type DrinkRow,
  type PhotoSaved,
  type VisitRow,
} from '../record/api'
import { MAX_PHOTOS } from '../record/PhotoSlots'
import type { Bean, Cafe, DrinkRecord, Photo, PhotoDraft, VisitRating } from '../record/types'
import { photosForDraft } from '../record/usePhotoPreviews'

/** 자세한 기록 화면의 방문 하나 (여러 잔 포함) */
export interface VisitDetail {
  id: string
  visitedAt: string
  isDetailed: boolean
  cafe: Cafe
  rating: VisitRating
  /** 저장한 순서대로 */
  drinks: DrinkRecord[]
  photos: Photo[]
}

export const visitKey = (id: string) => ['records', 'visit', id] as const

export function useVisit(id: string | undefined) {
  return useQuery({
    queryKey: visitKey(id ?? ''),
    enabled: Boolean(id),
    // 폼은 처음 불러온 값으로 고정하므로, 캐시에 남은 옛 값으로 열리지 않게 화면을 떠나면 바로 버리고 늘 새로 불러옵니다
    gcTime: 0,
    refetchOnMount: 'always',
    queryFn: async (): Promise<VisitDetail | null> => {
      if (!UUID.test(id!)) return null
      const { data, error } = await supabase
        .from('cn_visits')
        .select(
          `${VISIT_COLUMNS}, cafe:cn_cafes(${CAFE_COLUMNS}), photos:cn_photos(${PHOTO_COLUMNS}), drinks:cn_drinks(${DRINK_COLUMNS})`,
        )
        .eq('id', id!)
        .maybeSingle()
      if (error) throw error
      if (!data) return null
      const row = data as unknown as VisitRow & { drinks: DrinkRow[] }
      const drinks = [...row.drinks]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((d) => toDrinkRecord(d, row))
      return {
        id: row.id,
        visitedAt: row.visited_at,
        isDetailed: row.is_detailed,
        cafe: { ...(row.cafe as Cafe), tags: row.cafe?.tags ?? [] },
        rating: visitRating(row),
        drinks,
        photos: sortPhotos(row.photos ?? []),
      }
    },
  })
}

// ───────── 입력 중인 값 ─────────

export interface BeanDraft {
  name: string
  roaster: string
  originCountry: string
  originRegion: string
  varieties: string[]
  process: string | null
  roastLevel: 'light' | 'medium' | 'dark' | null
  roasterNotes: string[]
  isBlend: boolean | null
}

export interface DrinkDraft {
  /** 화면에서 쓰는 열쇠 (저장된 잔은 id와 같음) */
  key: string
  /** 저장된 잔이면 id */
  id: string | null
  beanId: string | null
  name: string
  drinkType: DrinkType
  brewMethod: string | null
  temperature: 'hot' | 'ice' | null
  size: string
  /** 입력란 글자 그대로 (저장할 때 정수로) */
  price: string
  stars: Stars
  reorder: 'yes' | 'maybe' | 'no' | null
  intensity: Record<string, number>
  typeScores: Record<string, number>
  qualities: string[]
  flavorTags: string[]
  /** 컵 노트를 보기 전에 고른 향미 (E-07) */
  blindTags: string[]
  /** 컵 노트를 가리고 고르는 중이면, 가리기 전에 이미 골라 둔 향미 (비교에서 뺌). 아니면 null */
  blindFrom: string[] | null
  note: string
  bean: BeanDraft
  /** 원두를 불러왔을 때의 값. 이와 달라진 칸만 저장합니다 (함께 쓰는 원두를 옛 값으로 덮어쓰지 않게) */
  beanBase: BeanDraft
}

export interface VisitDraft {
  drinks: DrinkDraft[]
  photos: PhotoDraft[]
  ratings: Record<CafeRatingKey, Stars>
  revisit: 'yes' | 'maybe' | 'no' | null
  memo: string
  cafeTags: string[]
}

export const EMPTY_BEAN: BeanDraft = {
  name: '',
  roaster: '',
  originCountry: '',
  originRegion: '',
  varieties: [],
  process: null,
  roastLevel: null,
  roasterNotes: [],
  isBlend: null,
}

const DRINK_TYPES: DrinkType[] = ['black', 'milk', 'cream', 'signature', 'decaf']

export function beanDraftFrom(b: Bean): BeanDraft {
  return {
    name: b.name ?? '',
    roaster: b.roaster ?? '',
    originCountry: b.origin_country ?? '',
    originRegion: b.origin_region ?? '',
    varieties: [...b.varieties],
    process: b.process,
    roastLevel: b.roast_level,
    roasterNotes: [...b.roaster_notes],
    isBlend: b.is_blend,
  }
}

export function drinkDraftFrom(d: DrinkRecord): DrinkDraft {
  const b = d.bean
  return {
    key: d.id,
    id: d.id,
    beanId: b?.id ?? null,
    name: d.name,
    drinkType: DRINK_TYPES.includes(d.drinkType as DrinkType)
      ? (d.drinkType as DrinkType)
      : 'black',
    brewMethod: d.brewMethod,
    temperature: d.temperature,
    size: d.size ?? '',
    price: d.price === null ? '' : String(d.price),
    stars: d.stars,
    reorder: d.reorder,
    intensity: { ...d.intensity },
    typeScores: { ...d.typeScores },
    qualities: [...d.qualities],
    flavorTags: [...d.flavorTags],
    blindTags: [...d.blindTags],
    blindFrom: null,
    note: d.note ?? '',
    bean: b ? beanDraftFrom(b) : EMPTY_BEAN,
    beanBase: b ? beanDraftFrom(b) : EMPTY_BEAN,
  }
}

/** 새로 더한 잔 (R-03) */
export function newDrinkDraft(): DrinkDraft {
  return {
    key: `new-${crypto.randomUUID()}`,
    id: null,
    beanId: null,
    name: '',
    drinkType: 'black',
    brewMethod: null,
    temperature: null,
    size: '',
    price: '',
    stars: 0,
    reorder: null,
    intensity: {},
    typeScores: {},
    qualities: [],
    flavorTags: [],
    blindTags: [],
    blindFrom: null,
    note: '',
    bean: EMPTY_BEAN,
    beanBase: EMPTY_BEAN,
  }
}

export function visitDraftFrom(v: VisitDetail): VisitDraft {
  return {
    drinks: v.drinks.map(drinkDraftFrom),
    photos: v.photos.map<PhotoDraft>((p) => ({
      key: p.id,
      kind: p.kind,
      existing: p,
      drinkKey: p.drink_id ?? undefined,
    })),
    ratings: { ...v.rating.ratings },
    revisit: v.rating.revisit,
    memo: v.rating.memo ?? '',
    cafeTags: [...v.cafe.tags],
  }
}

/**
 * 한 잔의 값 바꾸기. 같은 방문의 잔들이 같은 원두를 함께 쓰면 원두 값도 늘 같게 맞춥니다
 * (한 잔에서 고친 원두를 다른 잔의 옛 값이 저장할 때 덮어쓰지 않게, R-07).
 */
export function patchDrink(
  drinks: DrinkDraft[],
  key: string,
  patch: Partial<DrinkDraft>,
): DrinkDraft[] {
  const target = drinks.find((d) => d.key === key)
  // 원두를 골랐는데 다른 잔이 이미 쓰고 있으면, 그 잔에서 고친 값을 따릅니다
  const sibling = patch.beanId && drinks.find((d) => d.key !== key && d.beanId === patch.beanId)
  const edited = patch.bean && patch.beanId === undefined ? target?.beanId : null
  return drinks.map((d) => {
    if (d.key === key)
      return {
        ...d,
        ...patch,
        ...(sibling ? { bean: sibling.bean, beanBase: sibling.beanBase } : {}),
      }
    return edited && d.beanId === edited ? { ...d, bean: patch.bean! } : d
  })
}

// ───────── 임시 저장 (R-06) ─────────

export interface SavedVisitDraft {
  draft: VisitDraft
  /** 쓰는 동안 서버에 있던 잔·사진. 그 뒤 다른 곳에서 더한 것과 내가 뺀 것을 가립니다 */
  known: { drinks: string[]; photos: string[] }
  /** 쓰기 시작할 때의 기록 (그 사이 바뀌었는지 비교) */
  base: string
}

/** 저장된 기록의 지금 모습을 글자로 (임시 저장과 비교할 때) */
export function draftSignature(draft: VisitDraft): string {
  return JSON.stringify({ ...draft, photos: photosForDraft(draft.photos) })
}

/**
 * 임시 저장을 지금 서버의 기록에 맞춰 되살립니다.
 * - 그 사이 다른 곳에서 더한 잔·사진은 함께 넣고(넣지 않으면 저장할 때 지워짐), 지워진 것은 뺍니다.
 * - 원두는 내가 고치던 것이면 쓰던 값, 고치지 않았으면 서버의 지금 값으로 맞춥니다 (같은 원두를 쓰는 잔은 늘 같은 값).
 * - 나머지 값은 쓰던 내용을 따릅니다.
 */
export function restoreVisitDraft(saved: SavedVisitDraft, visit: VisitDetail): VisitDraft {
  const server = visitDraftFrom(visit)
  const drinks = [
    ...saved.draft.drinks.filter((d) => !d.id || visit.drinks.some((s) => s.id === d.id)),
    ...server.drinks.filter(
      (s) => !saved.known.drinks.includes(s.id!) && !saved.draft.drinks.some((d) => d.id === s.id),
    ),
  ]
  const photos = [
    ...saved.draft.photos.filter(
      (p) => !p.existing || visit.photos.some((s) => s.id === p.existing!.id),
    ),
    ...server.photos.filter(
      (s) =>
        !saved.known.photos.includes(s.existing!.id) &&
        !saved.draft.photos.some((p) => p.existing?.id === s.existing!.id),
    ),
  ]
  // 같은 원두의 기준이 될 잔: 내가 원두를 고치던 잔 → 서버의 잔
  const beanSource = (beanId: string) =>
    saved.draft.drinks.find((d) => d.beanId === beanId && beanEdited(d)) ??
    server.drinks.find((d) => d.beanId === beanId)
  // 3장이 넘으면 아직 올리지 않은 사진부터 뺍니다
  let room = MAX_PHOTOS - photos.filter((p) => p.existing).length
  return {
    ...saved.draft,
    drinks: (drinks.length ? drinks : server.drinks).map((d) => {
      const from = d.beanId ? beanSource(d.beanId) : undefined
      // 앱이 새로워지기 전에 남긴 임시 저장에는 새로 생긴 칸이 없으므로 서버의 값, 그다음 빈 값으로 채웁니다
      const drink = { ...newDrinkDraft(), ...server.drinks.find((s) => s.id === d.id), ...d }
      return from ? { ...drink, bean: from.bean, beanBase: from.beanBase } : drink
    }),
    photos: photos.filter((p) => p.existing || room-- > 0),
  }
}

const text = (s: string) => s.trim() || null

/** 원두 행 값. 하나도 적지 않았으면 null (원두 행을 만들지 않음) */
export function beanValues(b: BeanDraft) {
  const values = {
    name: text(b.name),
    roaster: text(b.roaster),
    origin_country: text(b.originCountry),
    origin_region: text(b.originRegion),
    varieties: b.varieties,
    process: b.process,
    roast_level: b.roastLevel,
    roaster_notes: b.roasterNotes,
    is_blend: b.isBlend,
  }
  const empty = Object.values(values).every(
    (v) => v === null || (Array.isArray(v) && v.length === 0),
  )
  return empty ? null : values
}

/** 불러온 원두에서 고친 칸만. 고치지 않았으면 빈 객체 */
export function beanChanges(d: Pick<DrinkDraft, 'bean' | 'beanBase'>) {
  const now = beanValues(d.bean) ?? {}
  const before: Record<string, unknown> = beanValues(d.beanBase) ?? {}
  return Object.fromEntries(
    Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k])),
  ) as Partial<NonNullable<ReturnType<typeof beanValues>>>
}

function beanEdited(d: DrinkDraft): boolean {
  return JSON.stringify(d.bean) !== JSON.stringify(d.beanBase)
}

/** 컵 노트를 가린 뒤에 새로 고른 향미 */
export function feltBlind(d: Pick<DrinkDraft, 'flavorTags' | 'blindFrom'>): string[] {
  return d.flavorTags.filter((t) => !d.blindFrom?.includes(t))
}

/** 이 잔의 컵 노트를 가려야 하는지: 이 잔이나 같은 원두를 쓰는 다른 잔이 가리고 고르는 중 */
export function notesHidden(d: DrinkDraft, drinks: DrinkDraft[]): boolean {
  // '이 잔만 따로 적기'로 원두 연결을 끊어도 컵 노트는 복사되어 남으므로 적힌 내용도 견줍니다
  const notes = (x: DrinkDraft) => x.bean.roasterNotes.join('\n')
  return drinks.some(
    (x) =>
      x.blindFrom &&
      (x.key === d.key ||
        (x.beanId && x.beanId === d.beanId) ||
        (notes(x) && notes(x) === notes(d))),
  )
}

/** 잔 행 값. 유형에 없는 평가 값은 버립니다 */
export function drinkValues(d: DrinkDraft, country: string) {
  const price = d.price.trim() === '' ? null : Math.max(0, Math.round(Number(d.price)))
  return {
    name: d.name.trim(),
    drink_type: d.drinkType,
    brew_method: d.brewMethod,
    temperature: d.temperature,
    size: text(d.size),
    price: price !== null && Number.isFinite(price) ? price : null,
    currency: price !== null && Number.isFinite(price) ? currencyFor(country).code : null,
    overall: toStored(d.stars),
    reorder: d.reorder,
    note: text(d.note),
    flavor_tags: d.flavorTags,
    // 공개하지 않고 저장하면 지금까지 고른 향미를 '보기 전에 고른 것'으로 남깁니다
    blind_tags: d.blindFrom ? feltBlind(d) : d.blindTags,
    ...scoresForType(d.drinkType, d.intensity, d.typeScores, d.qualities),
  }
}

export interface SaveCallbacks {
  /** 새 잔을 만들었을 때 (다시 저장할 때 같은 잔을 또 만들지 않도록 폼이 id를 기억) */
  onDrinkSaved: (key: string, id: string) => void
  /** 원두를 저장했을 때. 저장한 값을 새 기준으로 삼고, 같은 원두(oldId)를 쓰는 잔은 모두 새 id로 */
  onBeanSaved: (key: string, oldId: string | null, beanId: string, bean: BeanDraft) => void
  onPhotoSaved: PhotoSaved
}

/**
 * 지금 서버에 저장되어 있는 것. 처음 불러온 방문에서 시작해, 저장 단계가 성공할 때마다 바로 고칩니다.
 * 그래서 저장이 중간에 실패한 뒤 사용자가 새로 만든 잔·사진을 빼고 다시 저장해도, 그 행을 지울 수 있습니다.
 */
export interface Baseline {
  drinkIds: string[]
  /** 이 방문의 잔들이 쓰던 원두 (저장한 뒤 아무도 쓰지 않으면 지움) */
  beanIds: string[]
  photos: Photo[]
  cafeTags: string[]
}

export function baselineFrom(v: VisitDetail): Baseline {
  return {
    drinkIds: v.drinks.map((d) => d.id),
    beanIds: v.drinks.flatMap((d) => (d.bean ? [d.bean.id] : [])),
    photos: [...v.photos],
    cafeTags: [...v.cafe.tags],
  }
}

/**
 * 자세한 기록 저장 (PRD R-02·R-03, E-02~E-06): 매장 특징 태그 → 잔마다 원두·잔 → 뺀 잔 → 쓰지 않게 된 원두 → 사진 → 매장 평가.
 * 매장 평가와 함께 is_detailed를 마지막에 켜므로, 처음 자세히 쓰다 중간에 실패하면 "보완 필요" 배지가 남습니다.
 * 저장한 뒤 남은 잔들의 id를 (폼의 잔 key → id) 돌려줍니다.
 */
export async function saveVisitDetail(
  visit: { id: string; cafe: { id: string; country: string } },
  baseline: Baseline,
  draft: VisitDraft,
  userId: string,
  cb: SaveCallbacks,
): Promise<Map<string, string>> {
  const sameTags =
    draft.cafeTags.length === baseline.cafeTags.length &&
    draft.cafeTags.every((t) => baseline.cafeTags.includes(t))
  if (!sameTags) {
    const { error } = await supabase
      .from('cn_cafes')
      .update({ tags: draft.cafeTags })
      .eq('id', visit.cafe.id)
    if (error) throw error
    baseline.cafeTags = [...draft.cafeTags]
  }

  const idOfKey = new Map<string, string>()
  const usedBeans = new Set<string>()
  /** 이번에 저장한 원두 (여러 잔이 함께 쓰면 한 번만). 지워진 원두면 새로 만든 id */
  const savedBeans = new Map<string, string>()
  for (const d of draft.drinks) {
    const bean = beanValues(d.bean)
    let beanId = bean ? d.beanId : null
    if (bean && beanId && !savedBeans.has(beanId)) {
      const changes = beanChanges(d)
      const beans = supabase.from('cn_beans')
      const { data, error } = await (Object.keys(changes).length
        ? beans.update(changes).eq('id', beanId).select('id')
        : beans.select('id').eq('id', beanId))
      if (error) throw error
      // 그 사이 지워진 원두(임시 저장에서 되살린 경우)는 아래에서 새로 만듭니다
      if (data.length) {
        savedBeans.set(beanId, beanId)
        cb.onBeanSaved(d.key, beanId, beanId, d.bean)
      }
    }
    beanId = (beanId && savedBeans.get(beanId)) ?? null
    if (bean && !beanId) {
      const { data, error } = await supabase.from('cn_beans').insert(bean).select('id').single()
      if (error) throw error
      beanId = data.id
      // 원두 행만 생기고 잔 저장이 실패해도 다음에 지울 수 있게 기억합니다
      baseline.beanIds.push(beanId)
      if (d.beanId) savedBeans.set(d.beanId, beanId)
      cb.onBeanSaved(d.key, d.beanId, beanId, d.bean)
    }
    if (beanId) usedBeans.add(beanId)

    const values = { ...drinkValues(d, visit.cafe.country), bean_id: beanId }
    if (d.id) {
      const { error } = await supabase.from('cn_drinks').update(values).eq('id', d.id)
      if (error) throw error
      idOfKey.set(d.key, d.id)
    } else {
      const { data, error } = await supabase
        .from('cn_drinks')
        .insert({ visit_id: visit.id, ...values })
        .select('id')
        .single()
      if (error) throw error
      idOfKey.set(d.key, data.id)
      baseline.drinkIds.push(data.id)
      cb.onDrinkSaved(d.key, data.id)
    }
  }

  // 뺀 잔을 지웁니다
  const kept = [...idOfKey.values()]
  const removed = baseline.drinkIds.filter((id) => !kept.includes(id))
  if (removed.length) {
    const { error } = await supabase.from('cn_drinks').delete().in('id', removed)
    if (error) throw error
    baseline.drinkIds = kept
  }

  // 비우거나 바꾸거나 잔을 빼서 쓰지 않게 된 원두: 다른 방문의 잔도 쓰지 않으면 지웁니다
  await deleteUnusedBeans(baseline.beanIds.filter((id) => !usedBeans.has(id)))
  baseline.beanIds = [...usedBeans]

  // 음료 사진은 고른 잔에, 고르지 않았거나 그 잔을 뺐으면 첫 잔에 연결합니다
  const firstId = idOfKey.get(draft.drinks[0].key)!
  const drinkIdOf: DrinkIdOf = (p) =>
    p.kind !== 'drink' ? null : ((p.drinkKey && idOfKey.get(p.drinkKey)) ?? firstId)
  const uploaded: Photo[] = []
  await syncPhotos(userId, visit.id, baseline.photos, draft.photos, drinkIdOf, (key, photo) => {
    uploaded.push(photo)
    baseline.photos.push(photo)
    cb.onPhotoSaved(key, photo)
  })
  // 사진 맞추기가 끝났으면 서버의 사진은 "남긴 사진 + 새로 올린 사진"입니다
  baseline.photos = [...draft.photos.flatMap((p) => (p.existing ? [p.existing] : [])), ...uploaded]

  const ratings = Object.fromEntries(
    CAFE_RATINGS.map(({ id }) => [id, draft.ratings[id] > 0 ? toStored(draft.ratings[id]) : null]),
  )
  const { error } = await supabase
    .from('cn_visits')
    .update({
      ...ratings,
      revisit: draft.revisit,
      memo: text(draft.memo),
      is_detailed: true,
    })
    .eq('id', visit.id)
  if (error) throw error
  return idOfKey
}

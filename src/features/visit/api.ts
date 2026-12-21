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
  sortPhotos,
  syncPhotos,
  toDrinkRecord,
  visitRating,
  type DrinkIdOf,
  type DrinkRow,
  type PhotoSaved,
  type VisitRow,
} from '../record/api'
import type { Cafe, DrinkRecord, Photo, PhotoDraft, VisitRating } from '../record/types'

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
  note: string
  bean: BeanDraft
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
    note: d.note ?? '',
    bean: b
      ? {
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
      : EMPTY_BEAN,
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
    note: '',
    bean: EMPTY_BEAN,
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
    ...scoresForType(d.drinkType, d.intensity, d.typeScores, d.qualities),
  }
}

export interface SaveCallbacks {
  /** 새 잔을 만들었을 때 (다시 저장할 때 같은 잔을 또 만들지 않도록 폼이 id를 기억) */
  onDrinkSaved: (key: string, id: string) => void
  onBeanSaved: (key: string, beanId: string | null) => void
  onPhotoSaved: PhotoSaved
}

/**
 * 지금 서버에 저장되어 있는 것. 처음 불러온 방문에서 시작해, 저장 단계가 성공할 때마다 바로 고칩니다.
 * 그래서 저장이 중간에 실패한 뒤 사용자가 새로 만든 잔·사진을 빼고 다시 저장해도, 그 행을 지울 수 있습니다.
 */
export interface Baseline {
  drinks: { id: string; beanId: string | null }[]
  photos: Photo[]
  cafeTags: string[]
}

export function baselineFrom(v: VisitDetail): Baseline {
  return {
    drinks: v.drinks.map((d) => ({ id: d.id, beanId: d.bean?.id ?? null })),
    photos: [...v.photos],
    cafeTags: [...v.cafe.tags],
  }
}

/**
 * 자세한 기록 저장 (PRD R-02·R-03, E-02~E-06): 매장 특징 태그 → 잔마다 원두·잔 → 뺀 잔 → 사진 → 매장 평가.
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
  for (const d of draft.drinks) {
    let beanId = d.beanId
    const bean = beanValues(d.bean)
    const emptied = !bean && beanId ? beanId : null
    if (bean && beanId) {
      const { error } = await supabase.from('cn_beans').update(bean).eq('id', beanId)
      if (error) throw error
    } else if (bean) {
      const { data, error } = await supabase.from('cn_beans').insert(bean).select('id').single()
      if (error) throw error
      beanId = data.id
      cb.onBeanSaved(d.key, beanId)
      // 원두 행만 생기고 잔 저장이 실패해도 다음에 지울 수 있게 기억합니다
      const known = d.id && baseline.drinks.find((x) => x.id === d.id)
      if (known) known.beanId = beanId
    } else if (beanId) {
      beanId = null
    }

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
      cb.onDrinkSaved(d.key, data.id)
      baseline.drinks.push({ id: data.id, beanId })
    }
    const known = baseline.drinks.find((x) => x.id === idOfKey.get(d.key))
    if (known) known.beanId = beanId

    // 비운 원두: 잔에서 연결을 끊은 뒤 지웁니다 (원두 재사용은 P1이라 잔마다 원두가 하나)
    if (emptied) {
      const { error } = await supabase.from('cn_beans').delete().eq('id', emptied)
      if (error) throw error
      cb.onBeanSaved(d.key, null)
    }
  }

  // 뺀 잔과 그 잔의 원두를 지웁니다
  const removed = baseline.drinks.filter((b) => ![...idOfKey.values()].includes(b.id))
  if (removed.length) {
    const { error } = await supabase
      .from('cn_drinks')
      .delete()
      .in(
        'id',
        removed.map((d) => d.id),
      )
    if (error) throw error
    // 원두까지 지운 뒤에 기준값에서 뺍니다 (원두 삭제가 실패하면 다시 저장할 때 또 지움)
    const beans = removed.flatMap((d) => (d.beanId ? [d.beanId] : []))
    if (beans.length) {
      const del = await supabase.from('cn_beans').delete().in('id', beans)
      if (del.error) throw del.error
    }
    baseline.drinks = baseline.drinks.filter((b) => !removed.includes(b))
  }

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

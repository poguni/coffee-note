import { googlePlaceDetails } from '../../lib/places'
import { supabase } from '../../lib/supabase'
import { BUCKET } from '../record/api'
import { type Backup, fetchBackup, type Row, type Table, TABLES } from './backup'

/**
 * 백업 불러오기: JSON 백업에 있고 지금은 없는 것만 더합니다. 있는 기록은 고치거나 지우지 않습니다.
 * 그래서 중간에 끊겨도 다시 부르면 나머지만 이어서 들어갑니다.
 */

/** 화면에 그대로 보여 줄 문장이 담긴 오류 */
export class RestoreError extends Error {}

const isRow = (row: unknown): row is Record<string, unknown> =>
  typeof row === 'object' && row !== null && !Array.isArray(row)

/** 파일의 글 → 백업. 나중에 생긴 표가 없는 옛 백업도 읽습니다 */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    data = null
  }
  if (!isRow(data) || data.app !== 'coffee-note')
    throw new RestoreError(
      '커피 노트의 JSON 백업 파일이 아니에요. JSON으로 받은 파일을 골라 주세요.',
    )
  if (data.version !== 1)
    throw new RestoreError('이 앱에서 읽을 수 없는 버전의 백업이에요. 앱을 새로 고친 뒤 해 보세요.')
  const lists = TABLES.map((table) => {
    const rows = data[table] ?? []
    const ok =
      Array.isArray(rows) &&
      rows.every((r) => isRow(r) && (table === 'cn_collection_cafes' || typeof r.id === 'string'))
    if (!ok) throw new RestoreError('백업 파일의 내용이 망가져 있어 불러올 수 없어요.')
    return [table, rows]
  })
  return { ...data, ...Object.fromEntries(lists) } as Backup
}

export type RestorePlan = Pick<Backup, Table>

const PHOTOS_PER_VISIT = 3

/**
 * 더할 행 고르기. 매장·방문·잔처럼 이어진 것이 백업에도 지금도 없는 행은 뺍니다.
 * 지운 뒤 다시 저장한 매장(같은 장소 ID)이 있으면 그 매장에 잇습니다.
 */
export function planRestore(file: Backup, now: Backup): RestorePlan {
  const missing = (table: Exclude<Table, 'cn_collection_cafes'>) => {
    const have = new Set(now[table].map((r) => r.id))
    return file[table].filter((r) => !have.has(r.id))
  }
  const idsAfter = (table: Exclude<Table, 'cn_collection_cafes'>, added: Row[]) =>
    new Set<unknown>([...now[table], ...added].map((r) => r.id))

  const placeKey = (c: Row) =>
    c.provider_place_id ? `${String(c.provider)}:${String(c.provider_place_id)}` : null
  const byPlace = new Map(now.cn_cafes.map((c) => [placeKey(c), c.id]))
  const sameCafe = new Map<unknown, string>()
  const cafes = missing('cn_cafes').filter((c) => {
    const key = placeKey(c)
    const same = key && byPlace.get(key)
    if (same) sameCafe.set(c.id, same)
    return !same
  })
  const cafeIds = idsAfter('cn_cafes', cafes)
  const toCafe = <T extends Record<string, unknown>>(rows: T[]): T[] =>
    rows
      .map((r) => ({ ...r, cafe_id: sameCafe.get(r.cafe_id) ?? r.cafe_id }))
      .filter((r) => cafeIds.has(r.cafe_id))

  const visits = toCafe(missing('cn_visits'))
  const visitIds = idsAfter('cn_visits', visits)
  const beanIds = idsAfter('cn_beans', missing('cn_beans'))
  // 기록 번호는 서버가 넣는 순서대로 새로 매기므로, 처음 기록한 순서를 지킵니다
  const drinks = missing('cn_drinks')
    .filter((d) => visitIds.has(d.visit_id))
    .map((d) => ({ ...d, bean_id: beanIds.has(d.bean_id) ? d.bean_id : null }))
    .sort((a: Row, b: Row) => Number(a.seq) - Number(b.seq))
  // 앱처럼 잔에 쓰인 원두만 둡니다 (잔 없이 남은 원두는 볼 곳이 없음)
  const usedBeans = new Set<unknown>(drinks.map((d) => d.bean_id))
  const beans = missing('cn_beans').filter((b) => usedBeans.has(b.id))
  const drinkVisit = new Map([...now.cn_drinks, ...drinks].map((d: Row) => [d.id, d.visit_id]))

  // 방문마다 사진 3장, 대표 1장까지 (DB 규칙)
  const photos: Row[] = []
  for (const p of missing('cn_photos')) {
    if (!visitIds.has(p.visit_id)) continue
    const others = [...now.cn_photos, ...photos].filter((x) => x.visit_id === p.visit_id)
    if (others.length >= PHOTOS_PER_VISIT) continue
    photos.push({
      ...p,
      is_cover: Boolean(p.is_cover) && !others.some((x) => x.is_cover),
      drink_id: drinkVisit.get(String(p.drink_id)) === p.visit_id ? p.drink_id : null,
    })
  }

  const collections = missing('cn_collections')
  const collectionIds = idsAfter('cn_collections', collections)
  const linkKey = (x: Record<string, unknown>) => `${String(x.collection_id)}:${String(x.cafe_id)}`
  const linked = new Set(now.cn_collection_cafes.map(linkKey))
  const links = toCafe(file.cn_collection_cafes).filter((x) => {
    if (!collectionIds.has(x.collection_id) || linked.has(linkKey(x))) return false
    linked.add(linkKey(x))
    return true
  })

  return {
    cn_cafes: cafes,
    cn_visits: visits,
    cn_beans: beans,
    cn_drinks: drinks,
    cn_photos: photos,
    cn_bean_purchases: toCafe(missing('cn_bean_purchases')),
    cn_collections: collections,
    cn_collection_cafes: links,
  }
}

const CHUNK = 200

async function insertRows(table: Table, rows: Record<string, unknown>[], userId: string) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = rows.slice(i, i + CHUNK).map((r) => ({ ...r, user_id: userId }))
    const { error } = await supabase.from(table).insert(part as never)
    if (error?.code === '23505')
      throw new RestoreError(
        '백업의 기록 일부가 이미 다른 곳에 저장되어 있어 멈췄어요. 백업을 만든 계정으로 로그인했는지 확인해 주세요. 다른 기기에서도 불러오는 중이었다면 끝난 뒤에 다시 해 주세요.',
      )
    // 22: 값의 형식, 23: 저장 규칙에 맞지 않음
    if (error && /^2[23]/.test(error.code))
      throw new RestoreError(
        '백업 파일에 저장할 수 없는 값이 있어 멈췄어요. 파일을 고친 적이 있다면 처음 받은 파일로 다시 해 주세요.',
      )
    if (error) throw error
  }
}

/** 장소 검색 함수의 분당 제한(60회, 앱을 열 때의 좌표 갱신과 함께 셈)에 걸리지 않게, 많으면 쉬어 가며 묻습니다 */
const GOOGLE_FAST = 30
const GOOGLE_WAIT_MS = 1500

/**
 * 구글 매장은 백업에 좌표가 없어(약관) 장소 ID로 다시 받아 넣습니다. 넣지 못한 매장의 id를 돌려줍니다.
 * 구글에서 없어진 장소는 좌표 없이 직접 지정한 매장으로 남깁니다 (지도의 좌표 갱신과 같은 규칙).
 */
async function insertGoogleCafes(cafes: Row[], userId: string): Promise<Set<string>> {
  const failed = new Set<string>()
  for (const [i, cafe] of cafes.entries()) {
    if (i > 0 && cafes.length > GOOGLE_FAST) await new Promise((r) => setTimeout(r, GOOGLE_WAIT_MS))
    let place
    try {
      place = await googlePlaceDetails(String(cafe.provider_place_id))
    } catch (e) {
      console.warn('구글 매장의 위치를 받지 못했어요', e)
      failed.add(cafe.id)
      continue
    }
    const values = place
      ? { lat: place.lat, lng: place.lng, coords_fetched_at: new Date().toISOString() }
      : { provider: 'manual', provider_place_id: null }
    await insertRows('cn_cafes', [{ ...cafe, ...values }], userId)
  }
  return failed
}

/** 지금 없는 사진 가운데 파일이 서버에 남아 있는 것만, 경로에 계정 폴더를 붙여 돌려줍니다 (백업에는 파일이 없음) */
async function photosWithFile(file: Backup, now: Backup, userId: string): Promise<Row[]> {
  const have = new Set(now.cn_photos.map((p) => p.id))
  const photos = file.cn_photos.filter((p) => !have.has(p.id))
  const alive: Row[] = []
  for (let i = 0; i < photos.length; i += CHUNK) {
    const part = photos.slice(i, i + CHUNK).map((p) => ({
      ...p,
      storage_path: `${userId}/${String(p.storage_path)}`,
      thumb_path: `${userId}/${String(p.thumb_path)}`,
    }))
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(
      part.map((p) => p.storage_path),
      60,
    )
    if (error) throw error
    const found = new Set(data.filter((d) => !d.error).map((d) => d.path))
    alive.push(...part.filter((p) => found.has(p.storage_path)))
  }
  return alive
}

/** 불러오기 전에 보여 줄, 더할 것들 */
export async function previewRestore(file: Backup, userId: string): Promise<RestorePlan> {
  const now = await fetchBackup(userId)
  return planRestore({ ...file, cn_photos: await photosWithFile(file, now, userId) }, now)
}

export interface RestoreResult {
  /** 실제로 넣은 것 */
  added: RestorePlan
  /** 파일이 없어 되살리지 못한 사진 */
  lostPhotos: number
  /** 위치를 받지 못해 넣지 못한 구글 매장 (그 매장의 기록도 빠짐) */
  failedCafes: number
}

export async function restoreBackup(file: Backup, userId: string): Promise<RestoreResult> {
  // 미리 본 뒤 다른 기기에서 바뀌었을 수 있어 지금 상태로 다시 고릅니다
  const now = await fetchBackup(userId)
  const alive = await photosWithFile(file, now, userId)
  const { cn_cafes: cafes } = planRestore(file, now)
  const isGoogle = (c: Row) => c.provider === 'google'
  await insertRows(
    'cn_cafes',
    cafes.filter((c) => !isGoogle(c)),
    userId,
  )
  const failed = await insertGoogleCafes(cafes.filter(isGoogle), userId)

  // 넣지 못한 매장을 빼고, 이어진 것을 다시 고릅니다
  const cn_cafes = file.cn_cafes.filter((c) => !failed.has(c.id))
  const all = planRestore({ ...file, cn_cafes }, now)
  const added = planRestore({ ...file, cn_cafes, cn_photos: alive }, now)
  for (const table of TABLES)
    if (table !== 'cn_cafes') await insertRows(table, added[table], userId)
  return {
    added,
    lostPhotos: all.cn_photos.length - added.cn_photos.length,
    failedCafes: failed.size,
  }
}

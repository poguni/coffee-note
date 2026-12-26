import { googlePlaceDetails } from '../../lib/places'
import { supabase } from '../../lib/supabase'
import { BUCKET } from '../record/api'
import { type Backup, fetchBackup, type Row, type Table, TABLES } from './backup'
import { BACKUP_JSON, eachAtOnce, pathsOf, zipName } from './photoFiles'
import { isZip, type Unzipped, unzip } from './zip'

/**
 * 백업 불러오기: 백업(JSON, 사진까지 담은 ZIP)에 있고 지금은 없는 것만 더합니다. 있는 기록은 고치거나 지우지 않습니다.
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
      '커피 노트의 백업 파일이 아니에요. JSON이나 ZIP으로 받은 파일을 골라 주세요.',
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

/** 고른 백업 파일. files는 ZIP에 담긴 사진 파일 (JSON이면 비어 있음) */
export interface BackupFile {
  data: Backup
  files: Unzipped
}

export async function openBackup(picked: Blob): Promise<BackupFile> {
  if (!(await isZip(picked))) return { data: parseBackup(await picked.text()), files: new Map() }
  const files = await unzip(picked).catch((e: unknown): Unzipped => {
    console.warn('ZIP을 열지 못했어요', e)
    return new Map()
  })
  const json = await files.get(BACKUP_JSON)?.()
  if (!json)
    throw new RestoreError(
      '백업 ZIP 파일을 읽을 수 없어요. 다 받아지지 않았거나 다시 압축한 파일일 수 있으니, 처음 받은 파일로 해 주세요.',
    )
  return { data: parseBackup(new TextDecoder().decode(json)), files }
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

interface PhotoFiles {
  /** 지금 없는 사진 가운데 보기용 파일이 서버나 ZIP에 있는 것 */
  alive: Row[]
  /** 되살릴 사진의 id → 먼저 올릴 파일의 경로 */
  refills: Map<string, string[]>
  /** 기록은 남아 있는데 서버의 파일만 사라진 사진과, ZIP에서 올릴 파일의 경로. noFull은 썸네일만 채울 수 있음 */
  broken: { photo: Row; paths: string[]; noFull: boolean }[]
}

/** 백업의 사진 파일이 서버에 있는지 보고, 없으면 ZIP에서 찾습니다 */
async function checkPhotoFiles(
  { data: file, files }: BackupFile,
  now: Backup,
  userId: string,
): Promise<PhotoFiles> {
  const have = new Set(now.cn_photos.map((p) => p.id))
  // 이미 있는 사진은 ZIP으로 채울 수 있을 때만 살핍니다
  const photos = file.cn_photos.filter(
    (p) => !have.has(p.id) || pathsOf(p).some((path) => files.has(zipName(path))),
  )
  const found: PhotoFiles = { alive: [], refills: new Map(), broken: [] }
  for (let i = 0; i < photos.length; i += CHUNK) {
    const part = photos.slice(i, i + CHUNK)
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(
      part.flatMap(pathsOf).map((path) => `${userId}/${path}`),
      60,
    )
    if (error) throw error
    const onServer = new Set(data.filter((d) => !d.error).map((d) => d.path))
    for (const photo of part) {
      const missing = pathsOf(photo).filter((path) => !onServer.has(`${userId}/${path}`))
      const paths = missing.filter((path) => files.has(zipName(path)))
      const [full] = pathsOf(photo)
      const noFull = missing.includes(full) && !paths.includes(full)
      if (have.has(photo.id)) {
        if (paths.length) found.broken.push({ photo, paths, noFull })
        continue
      }
      if (noFull) continue
      found.alive.push(photo)
      if (paths.length) found.refills.set(photo.id, paths)
    }
  }
  return found
}

/**
 * ZIP의 사진 파일을 서버의 원래 자리에 올립니다. 꼭 있어야 하는 파일(required)이 ZIP 안에서 망가졌으면 false.
 * 썸네일만 망가졌으면 원래 사진은 살립니다.
 */
async function uploadFiles(
  paths: string[],
  required: string,
  files: Unzipped,
  userId: string,
): Promise<boolean> {
  for (const path of paths) {
    const bytes = await files.get(zipName(path))?.()
    if (!bytes) {
      if (path === required) return false
      continue
    }
    const { error } = await supabase.storage.from(BUCKET).upload(`${userId}/${path}`, bytes, {
      contentType: path.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
    })
    // 그 사이 다른 기기에서 올렸으면 그대로 둡니다
    if (error && error.status !== 409 && error.statusCode !== '409') throw error
  }
  return true
}

/** 사진 행을 넣을 때는 경로에 계정 폴더를 붙입니다 */
const withUser = (photo: Row, userId: string): Row => ({
  ...photo,
  storage_path: `${userId}/${String(photo.storage_path)}`,
  thumb_path: `${userId}/${String(photo.thumb_path)}`,
})

export interface RestorePreview {
  plan: RestorePlan
  /** 기록은 있는데 사라진 파일을 ZIP으로 채울 사진 수 */
  brokenPhotos: number
}

/** 불러오기 전에 보여 줄, 더할 것들 */
export async function previewRestore(file: BackupFile, userId: string): Promise<RestorePreview> {
  const now = await fetchBackup(userId)
  const { alive, broken } = await checkPhotoFiles(file, now, userId)
  return {
    plan: planRestore({ ...file.data, cn_photos: alive }, now),
    brokenPhotos: broken.length,
  }
}

export interface RestoreResult {
  /** 실제로 넣은 것 */
  added: RestorePlan
  /** 사라진 파일을 채운 사진 */
  fixedPhotos: number
  /** 파일이 없거나 망가져 되살리지 못한 사진 */
  lostPhotos: number
  /** 위치를 받지 못해 넣지 못한 구글 매장 (그 매장의 기록도 빠짐) */
  failedCafes: number
}

export async function restoreBackup(
  backupFile: BackupFile,
  userId: string,
  onProgress: (done: number, total: number) => void,
): Promise<RestoreResult> {
  const { data: file, files } = backupFile
  // 미리 본 뒤 다른 기기에서 바뀌었을 수 있어 지금 상태로 다시 고릅니다
  const now = await fetchBackup(userId)
  const { alive, refills, broken } = await checkPhotoFiles(backupFile, now, userId)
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
    if (table !== 'cn_cafes' && table !== 'cn_photos') await insertRows(table, added[table], userId)

  // 파일이 서버에 있는 사진은 행만 넣고, 나머지는 한 장씩 파일을 올린 뒤 넣습니다 (끊겨도 이어서 할 수 있게)
  const photos = added.cn_photos
  await insertRows(
    'cn_photos',
    photos.filter((p) => !refills.has(p.id)).map((p) => withUser(p, userId)),
    userId,
  )
  const damaged = new Set<string>()
  const uploads = [
    ...photos.flatMap((p) => {
      const paths = refills.get(p.id)
      return paths ? [{ photo: p, paths, isNew: true }] : []
    }),
    ...broken.map((b) => ({ ...b, isNew: false })),
  ]
  let done = 0
  if (uploads.length) onProgress(0, uploads.length)
  await eachAtOnce(uploads, async ({ photo, paths, isNew }) => {
    const required = isNew ? pathsOf(photo)[0] : paths[0]
    if (!(await uploadFiles(paths, required, files, userId))) damaged.add(photo.id)
    else if (isNew) await insertRows('cn_photos', [withUser(photo, userId)], userId)
    onProgress(++done, uploads.length)
  })

  const restored = photos.filter((p) => !damaged.has(p.id))
  const fixedPhotos = broken.filter((b) => !b.noFull && !damaged.has(b.photo.id)).length
  return {
    added: { ...added, cn_photos: restored },
    fixedPhotos,
    lostPhotos: all.cn_photos.length - restored.length + (broken.length - fixedPhotos),
    failedCafes: failed.size,
  }
}

/**
 * 사진 EXIF 읽기 (2026-12-21 사용자 요청: 나중에 쓸 수 있게 EXIF를 남김).
 * 줄인 사진은 캔버스로 다시 그리면서 EXIF가 사라지므로, 올리기 전에 원본에서 읽어 cn_photos에 저장합니다.
 * - exif: 읽은 태그 전체 (JSON으로 바꿀 수 없는 바이너리·제조사 데이터는 뺌)
 * - taken_at·lat·lng: 찾기 쉽게 따로 (위치가 0,0이거나 범위를 벗어나면 비움)
 * 방향(Orientation)은 사진을 이미 바로 세워 저장하므로 원래 값 그대로 기록만 해 둡니다.
 */
import type { Json } from './database.types'

export interface PhotoExif {
  exif: Record<string, Json>
  taken_at: string | null
  lat: number | null
  lng: number | null
}

export const EMPTY_EXIF: PhotoExif = { exif: {}, taken_at: null, lat: null, lng: null }

/** 저장하지 않는 태그: 바이너리이거나 크고 쓸모가 적은 것 */
const SKIP = new Set([
  'MakerNote',
  'UserComment',
  'thumbnail',
  'PrintIM',
  'ComponentsConfiguration',
])
const MAX_TEXT = 300
const MAX_ARRAY = 32
/** DB 제약(16KB)보다 여유 있게 */
const MAX_JSON = 12_000

function toJsonValue(value: unknown): Json | undefined {
  if (value === null || value === undefined) return undefined
  if (value instanceof Date) return isNaN(value.getTime()) ? undefined : value.toISOString()
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const text = value.replace(/\0/g, '').trim()
    return text ? text.slice(0, MAX_TEXT) : undefined
  }
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ARRAY).map(toJsonValue)
    return items.every((v) => typeof v === 'number' || typeof v === 'string')
      ? (items as Json[])
      : undefined
  }
  return undefined // 바이너리(Uint8Array 등)와 중첩 객체는 뺌
}

/** exifr가 돌려준 값을 DB(jsonb)에 넣을 수 있는 모양으로 */
export function toPhotoExif(raw: Record<string, unknown> | null | undefined): PhotoExif {
  if (!raw) return EMPTY_EXIF
  const exif: Record<string, Json> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (SKIP.has(key)) continue
    const v = toJsonValue(value)
    if (v !== undefined) exif[key] = v
  }
  // 너무 크면 긴 글자 값부터 뺍니다
  while (JSON.stringify(exif).length > MAX_JSON) {
    const longest = Object.entries(exif).sort(
      (a, b) => JSON.stringify(b[1]).length - JSON.stringify(a[1]).length,
    )[0]
    if (!longest) break
    delete exif[longest[0]]
  }

  const date = raw.DateTimeOriginal ?? raw.CreateDate
  const taken_at = date instanceof Date && !isNaN(date.getTime()) ? date.toISOString() : null
  let lat = typeof raw.latitude === 'number' ? raw.latitude : null
  let lng = typeof raw.longitude === 'number' ? raw.longitude : null
  const valid =
    lat !== null &&
    lng !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    (lat !== 0 || lng !== 0)
  if (!valid) lat = lng = null
  return { exif, taken_at, lat, lng }
}

/** 원본 사진에서 EXIF를 읽습니다. 없거나 읽지 못해도 사진 올리기는 계속합니다 */
export async function readExif(file: Blob | ArrayBuffer): Promise<PhotoExif> {
  try {
    const { default: exifr } = await import('exifr')
    const raw = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      ifd1: false,
      interop: false,
      makerNote: false,
      userComment: false,
      xmp: false,
      icc: false,
      iptc: false,
      jfif: false,
      ihdr: false,
      mergeOutput: true,
    })
    return toPhotoExif(raw as Record<string, unknown> | undefined)
  } catch {
    return EMPTY_EXIF
  }
}

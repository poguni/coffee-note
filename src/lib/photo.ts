/**
 * 사진 줄이기 (PRD P-04, 구현 계획 4.7). 여행 수첩(lib/photo.ts)에서 검증한 방식을 옮겼습니다.
 * - 보기용은 설정의 사진 화질을 따릅니다: 기본 1600px·500KB / 중간 2000px·1MB / 원본 그대로
 * - 썸네일: 긴 변 800px (화질 설정과 상관없이)
 * - WebP를 만들 수 없는 브라우저(아이폰 Safari 등)는 같은 크기의 JPEG
 * - 캔버스로 다시 그리면 파일의 EXIF는 사라지므로, 원본에서 먼저 읽어 함께 돌려줍니다 (cn_photos.exif 등에 저장)
 */
import { readExif, type PhotoExif } from './exif'

export const THUMB_SIZE = 800
const THUMB_BYTES = 200 * 1024
/** 사진 버킷(cn-photos)의 장당 한도와 같습니다 */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

export const PHOTO_QUALITIES = ['standard', 'medium', 'original'] as const
export type PhotoQuality = (typeof PHOTO_QUALITIES)[number]
export const DEFAULT_PHOTO_QUALITY: PhotoQuality = 'standard'

/** 화질별 긴 변 최대 길이(null이면 줄이지 않음)와 목표 용량 */
export const PHOTO_QUALITY_SPECS: Record<PhotoQuality, { max: number | null; bytes: number }> = {
  standard: { max: 1600, bytes: 500 * 1024 },
  medium: { max: 2000, bytes: 1024 * 1024 },
  original: { max: null, bytes: MAX_UPLOAD_BYTES },
}

export function isPhotoQuality(value: unknown): value is PhotoQuality {
  return (PHOTO_QUALITIES as readonly unknown[]).includes(value)
}

/** 사용자에게 그대로 보여 줄 수 있는 사진 오류 */
export class PhotoError extends Error {}

export interface PreparedPhoto {
  full: Blob
  thumb: Blob
  ext: 'webp' | 'jpg'
  width: number
  height: number
  /** 원본 사진의 EXIF (없으면 빈 값) */
  exif: PhotoExif
}

/** 긴 변이 max를 넘지 않게 줄인 크기 (키우지는 않음) */
export function fitSize(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** 크게 줄일 때 거치는 중간 크기: 반씩 줄이다가 마지막에 맞춥니다 (계단 현상 방지). 예: 4000 → 2000 → 1000 → 800 */
export function halvingSteps(from: number, to: number): number[] {
  const steps: number[] = []
  let size = from
  while (size / 2 >= to) {
    size = Math.round(size / 2)
    steps.push(size)
  }
  if (steps.at(-1) !== to) steps.push(to)
  return steps
}

/** 저장 경로: {user_id}/{visit_id}/{파일 이름}.{확장자}, 썸네일은 _thumb800 */
export function photoPaths(userId: string, visitId: string, name: string, ext: 'webp' | 'jpg') {
  const base = `${userId}/${visitId}/${name}`
  return { full: `${base}.${ext}`, thumb: `${base}_thumb800.${ext}` }
}

function drawTo(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new PhotoError('사진을 처리하지 못했어요. 다시 시도해 주세요.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  return canvas
}

function draw(image: ImageBitmap, max: number): HTMLCanvasElement {
  const size = fitSize(image.width, image.height, max)
  const long = Math.max(image.width, image.height)
  const target = Math.max(size.width, size.height)
  let canvas: HTMLCanvasElement | null = null
  for (const step of halvingSteps(long, target)) {
    const last = step === target
    const scale = step / long
    canvas = drawTo(
      canvas ?? image,
      last ? size.width : Math.round(image.width * scale),
      last ? size.height : Math.round(image.height * scale),
    )
  }
  return canvas ?? drawTo(image, size.width, size.height)
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/** 목표 용량 아래가 될 때까지 화질을 조금씩 낮춥니다 */
async function encode(canvas: HTMLCanvasElement, type: string, target: number): Promise<Blob> {
  let last: Blob | null = null
  for (const quality of [0.82, 0.72, 0.62, 0.5]) {
    last = await toBlob(canvas, type, quality)
    if (!last) break
    if (last.size <= target) return last
  }
  if (!last) throw new PhotoError('사진을 처리하지 못했어요. 다시 시도해 주세요.')
  return last
}

/** 아이폰 Safari 캔버스의 최대 면적(약 16.7MP). 원본도 이 안으로만 다시 그립니다 */
const MAX_CANVAS_AREA = 16_777_216

/** 줄이지 않는 원본을 다시 그릴 때의 긴 변: 캔버스 면적 한도를 넘으면 그 안으로 줄입니다 */
export function canvasMax(width: number, height: number) {
  const scale = Math.min(1, Math.sqrt(MAX_CANVAS_AREA / (width * height)))
  return Math.floor(Math.max(width, height) * scale)
}

const TOO_LARGE =
  '사진이 너무 커서 올릴 수 없어요(장당 50MB까지). 설정에서 사진 화질을 낮춰 주세요.'

/**
 * AI에게 보낼 사진: 긴 변 2000px 안으로 줄인 JPEG의 data 주소.
 * 다시 그리면서 촬영 위치 같은 EXIF가 사라집니다.
 */
export async function photoForAi(photo: Blob): Promise<string> {
  let image: ImageBitmap
  try {
    image = await createImageBitmap(photo, { imageOrientation: 'from-image' })
  } catch {
    throw new PhotoError('이 사진은 브라우저에서 열 수 없는 형식이에요. JPG로 바꿔 골라 주세요.')
  }
  try {
    const small = await encode(draw(image, 2000), 'image/jpeg', 1024 * 1024)
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(small)
    })
  } finally {
    image.close()
  }
}

export async function preparePhoto(
  file: File,
  quality: PhotoQuality = DEFAULT_PHOTO_QUALITY,
): Promise<PreparedPhoto> {
  const spec = PHOTO_QUALITY_SPECS[quality]
  const exif = await readExif(file)
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new PhotoError(
      `이 사진(${file.name})은 브라우저에서 열 수 없는 형식이에요. JPG로 바꿔 올려 주세요.`,
    )
  }
  try {
    const thumbCanvas = draw(image, THUMB_SIZE)

    // 원본: JPEG·WebP 파일은 다시 저장하지 않고 그대로 올립니다 (파일 안 EXIF도 남음). 썸네일은 같은 형식으로
    const asIs =
      quality === 'original' && (file.type === 'image/jpeg' || file.type === 'image/webp')
    if (asIs) {
      if (file.size > MAX_UPLOAD_BYTES) throw new PhotoError(TOO_LARGE)
      const ext: PreparedPhoto['ext'] = file.type === 'image/webp' ? 'webp' : 'jpg'
      const thumb = await encode(thumbCanvas, file.type, THUMB_BYTES)
      // Safari처럼 캔버스로 WebP를 못 만들면 PNG가 나오므로, 그때는 아래에서 JPEG로 다시 저장합니다
      if (thumb.type === file.type)
        return { full: file, thumb, ext, width: image.width, height: image.height, exif }
    }

    const fullCanvas = draw(image, spec.max ?? canvasMax(image.width, image.height))
    // WebP를 지원하지 않는 브라우저는 요청한 형식 대신 PNG를 돌려주므로 확인 후 JPEG로 만듭니다
    let full = await encode(fullCanvas, 'image/webp', spec.bytes)
    let ext: PreparedPhoto['ext'] = 'webp'
    if (full.type !== 'image/webp') {
      full = await encode(fullCanvas, 'image/jpeg', spec.bytes)
      ext = 'jpg'
    }
    if (full.size > MAX_UPLOAD_BYTES) throw new PhotoError(TOO_LARGE)
    const thumb = await encode(
      thumbCanvas,
      ext === 'webp' ? 'image/webp' : 'image/jpeg',
      THUMB_BYTES,
    )
    return { full, thumb, ext, width: fullCanvas.width, height: fullCanvas.height, exif }
  } finally {
    image.close()
  }
}

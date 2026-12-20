/**
 * 사진 줄이기 (PRD P-04, 구현 계획 4.7). 여행 수첩(lib/photo.ts)에서 검증한 방식을 옮겼습니다.
 * - 보기용: 긴 변 1600px, 장당 500KB 이하 목표 / 썸네일: 긴 변 800px
 * - WebP를 만들 수 없는 브라우저(아이폰 Safari 등)는 같은 크기의 JPEG
 * - 캔버스로 다시 그리면 파일의 EXIF는 사라지므로, 원본에서 먼저 읽어 함께 돌려줍니다 (cn_photos.exif 등에 저장)
 */
import { readExif, type PhotoExif } from './exif'

export const FULL_SIZE = 1600
export const THUMB_SIZE = 800
const FULL_BYTES = 500 * 1024
const THUMB_BYTES = 200 * 1024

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

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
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
    const fullCanvas = draw(image, FULL_SIZE)
    const thumbCanvas = draw(image, THUMB_SIZE)
    // WebP를 지원하지 않는 브라우저는 요청한 형식 대신 PNG를 돌려주므로 확인 후 JPEG로 만듭니다
    let full = await encode(fullCanvas, 'image/webp', FULL_BYTES)
    let ext: PreparedPhoto['ext'] = 'webp'
    if (full.type !== 'image/webp') {
      full = await encode(fullCanvas, 'image/jpeg', FULL_BYTES)
      ext = 'jpg'
    }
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

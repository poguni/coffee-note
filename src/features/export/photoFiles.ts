import { supabase } from '../../lib/supabase'
import { BUCKET } from '../record/api'
import type { Backup, Row } from './backup'
import { zip } from './zip'

/** 사진까지 담은 백업(ZIP): coffee-note.json과 photos/ 폴더의 사진 파일 */

export const BACKUP_JSON = 'coffee-note.json'
/** 백업에 적힌 사진 경로(계정 폴더를 뗀 것) → ZIP 안의 이름 */
export const zipName = (path: unknown) => `photos/${String(path)}`
/** 사진 한 장의 파일 두 개(보기용, 썸네일)의 경로 */
export const pathsOf = (photo: Row) => [String(photo.storage_path), String(photo.thumb_path)]

const AT_ONCE = 4

/** 몇 개씩 나란히 처리합니다. 하나가 실패하면 하던 것만 마치고 멈춘 뒤 오류를 던집니다 */
export async function eachAtOnce<T>(items: T[], work: (item: T) => Promise<void>) {
  const queue = items.values()
  const errors: unknown[] = []
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (const item of queue) {
        if (errors.length) return
        try {
          await work(item)
        } catch (e) {
          errors.push(e)
        }
      }
    }),
  )
  if (errors.length) throw errors[0]
}

const TRIES = 3

/** 사진 파일 받기. 서버에 없으면 null, 잠깐 끊긴 것이면 다시 해 봅니다 */
async function downloadFile(userId: string, path: string): Promise<Blob | null> {
  for (let tried = 1; ; tried++) {
    try {
      const { data, error } = await supabase.storage.from(BUCKET).download(`${userId}/${path}`)
      if (!error) return data
      if (error.status !== 404 && !['404', 'NoSuchKey'].includes(error.statusCode ?? ''))
        throw error
      // 로그인이 풀려도 서버는 '파일 없음'으로 답하므로, 아직 이 계정인지 봅니다
      const { data: auth } = await supabase.auth.getSession()
      if (auth.session?.user.id !== userId) throw new Error('사진을 받는 중에 로그인이 풀렸어요')
      return null
    } catch (e) {
      if (tried === TRIES) throw e
      await new Promise((r) => setTimeout(r, tried * 1000))
    }
  }
}

export interface PhotoBackup {
  blob: Blob
  /** 담은 사진 수 */
  photos: number
  /** 서버에 파일이 없어 담지 못한 사진 수 */
  lost: number
  /** 원래 사진은 담았지만 목록용 작은 사진(썸네일)이 서버에 없던 수 */
  lostThumbs: number
}

export async function zipBackup(
  backup: Backup,
  userId: string,
  onProgress: (done: number, total: number) => void,
): Promise<PhotoBackup> {
  const files = [{ name: BACKUP_JSON, blob: new Blob([JSON.stringify(backup, null, 2)]) }]
  const total = backup.cn_photos.length
  let done = 0
  let lost = 0
  let lostThumbs = 0
  onProgress(0, total)
  await eachAtOnce(backup.cn_photos, async (photo) => {
    const [full, thumb] = pathsOf(photo)
    const blob = await downloadFile(userId, full)
    const small = await downloadFile(userId, thumb)
    if (blob) files.push({ name: zipName(full), blob })
    else lost++
    if (small) files.push({ name: zipName(thumb), blob: small })
    else if (blob) lostThumbs++
    onProgress(++done, total)
  })
  return { blob: await zip(files), photos: total - lost, lost, lostThumbs }
}

import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react'
import type { PhotoDraft } from './types'

/**
 * 새 사진의 미리보기 주소: 임시 저장에서 되살린 사진에는 주소를 새로 만들고,
 * 화면을 떠날 때 모두 돌려줍니다.
 */
export function usePhotoPreviews(
  photos: PhotoDraft[],
  setPhotos: Dispatch<SetStateAction<PhotoDraft[]>>,
) {
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  const setRef = useRef(setPhotos)
  useEffect(() => {
    const urls = new Map<string, string>()
    for (const p of photosRef.current)
      if (p.prepared && !p.previewUrl) urls.set(p.key, URL.createObjectURL(p.prepared.thumb))
    if (urls.size)
      setRef.current((prev) =>
        prev.map((p) => (urls.has(p.key) ? { ...p, previewUrl: urls.get(p.key) } : p)),
      )
    return () => photosRef.current.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl))
  }, [])
}

/** 임시 저장에 넣을 사진: 이 화면에서만 쓰는 미리보기 주소는 뺍니다 */
export function photosForDraft(photos: PhotoDraft[]): PhotoDraft[] {
  return photos.map((p) => {
    const kept = { ...p }
    delete kept.previewUrl
    return kept
  })
}

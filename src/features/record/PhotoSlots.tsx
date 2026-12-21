import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { PHOTO_KIND_LABEL, type PhotoKind } from '../../content/drinks'
import { PhotoError, preparePhoto } from '../../lib/photo'
import { useQueryClient } from '@tanstack/react-query'
import { fetchSettings, settingsKey, type Settings } from '../settings/api'
import ui from '../../components/ui.module.css'
import styles from './PhotoSlots.module.css'
import type { PhotoDraft } from './types'

export const MAX_PHOTOS = 3
const KIND_ORDER: PhotoKind[] = ['drink', 'bean', 'cafe']

/**
 * 사진 3칸 (PRD P-01~P-03): 카메라·앨범에서 고르면 바로 줄여 두고(저장할 때 올림),
 * 사진마다 음료·원두 카드·매장을 고르며, 첫 사진이 대표 사진입니다.
 */
export function PhotoSlots({
  photos,
  setPhotos,
  urls,
  drinks,
}: {
  photos: PhotoDraft[]
  /** 함수형 갱신을 쓰므로, 사진을 줄이는 동안 다른 칸을 바꿔도 덮어쓰지 않습니다 */
  setPhotos: Dispatch<SetStateAction<PhotoDraft[]>>
  /** 이미 올린 사진의 썸네일 주소 */
  urls: Record<string, string>
  /** 자세한 기록: 잔이 여럿이면 음료 사진마다 어느 잔인지 고릅니다 (R-03) */
  drinks?: { key: string; label: string }[]
}) {
  const id = useId()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nextKind = KIND_ORDER.find((k) => !photos.some((p) => p.kind === k)) ?? 'drink'
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function add(file: File | undefined) {
    if (!file) return
    setError(null)
    setBusy(true)
    try {
      // 설정의 사진 화질: 아직 불러오지 않았으면 기다립니다 (원본을 골랐는데 줄여 버리면 되돌릴 수 없음)
      let settings: Settings
      try {
        settings = await qc.ensureQueryData({ queryKey: settingsKey, queryFn: fetchSettings })
      } catch {
        throw new PhotoError(
          '사진 화질 설정을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요.',
        )
      }
      const prepared = await preparePhoto(file, settings.photoQuality)
      // 줄이는 동안 창을 닫았으면 미리보기 주소를 만들지 않습니다 (주소 누수 방지)
      if (!mounted.current) return
      const kind = nextKind
      setPhotos((prev) =>
        prev.length >= MAX_PHOTOS
          ? prev
          : [
              ...prev,
              {
                key: crypto.randomUUID(),
                kind,
                prepared,
                previewUrl: URL.createObjectURL(prepared.thumb),
              },
            ],
      )
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof PhotoError ? e.message : '사진을 처리하지 못했어요. 다시 시도해 주세요.',
        )
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  function remove(key: string) {
    const target = photos.find((p) => p.key === key)
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl)
    setPhotos((prev) => prev.filter((p) => p.key !== key))
  }

  function makeCover(key: string) {
    setPhotos((prev) => {
      const target = prev.find((p) => p.key === key)
      return target ? [target, ...prev.filter((p) => p.key !== key)] : prev
    })
  }

  function setKind(key: string, kind: PhotoKind) {
    setPhotos((prev) => prev.map((p) => (p.key === key ? { ...p, kind } : p)))
  }

  function setDrink(key: string, drinkKey: string) {
    setPhotos((prev) => prev.map((p) => (p.key === key ? { ...p, drinkKey } : p)))
  }

  return (
    <div className={styles.wrap}>
      <ul className={styles.grid}>
        {photos.map((p, i) => {
          const src = p.previewUrl ?? (p.existing ? urls[p.existing.thumb_path] : undefined)
          return (
            <li key={p.key} className={styles.slot}>
              {src ? (
                <img
                  className={styles.img}
                  src={src}
                  alt={`${PHOTO_KIND_LABEL[p.kind]} 사진 ${i + 1}`}
                />
              ) : (
                <span
                  className={styles.img}
                  role="img"
                  aria-label={`${PHOTO_KIND_LABEL[p.kind]} 사진 ${i + 1}`}
                />
              )}
              {i === 0 && <span className={styles.cover}>대표</span>}
              <div className={styles.controls}>
                <label className="sr-only" htmlFor={`${id}-${p.key}`}>
                  사진 {i + 1} 종류
                </label>
                <select
                  id={`${id}-${p.key}`}
                  className={styles.kind}
                  value={p.kind}
                  onChange={(e) => setKind(p.key, e.target.value as PhotoKind)}
                >
                  {KIND_ORDER.map((k) => (
                    <option key={k} value={k}>
                      {PHOTO_KIND_LABEL[k]}
                    </option>
                  ))}
                </select>
                {drinks && drinks.length > 1 && p.kind === 'drink' && (
                  <>
                    <label className="sr-only" htmlFor={`${id}-${p.key}-drink`}>
                      사진 {i + 1}의 잔
                    </label>
                    <select
                      id={`${id}-${p.key}-drink`}
                      className={styles.kind}
                      value={drinks.some((d) => d.key === p.drinkKey) ? p.drinkKey : drinks[0].key}
                      onChange={(e) => setDrink(p.key, e.target.value)}
                    >
                      {drinks.map((d) => (
                        <option key={d.key} value={d.key}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <div className={styles.row}>
                  {i > 0 && (
                    <button type="button" className={styles.small} onClick={() => makeCover(p.key)}>
                      대표로
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.small}
                    aria-label={`사진 ${i + 1} 빼기`}
                    onClick={() => remove(p.key)}
                  >
                    빼기
                  </button>
                </div>
              </div>
            </li>
          )
        })}
        {photos.length < MAX_PHOTOS && (
          <li className={styles.slot}>
            <label className={styles.add} data-busy={busy || undefined}>
              <input
                className="sr-only"
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(e) => {
                  void add(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              <span>{busy ? '사진 줄이는 중…' : `+ ${PHOTO_KIND_LABEL[nextKind]}`}</span>
            </label>
          </li>
        )}
      </ul>
      {error && (
        <p className={ui.alert} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

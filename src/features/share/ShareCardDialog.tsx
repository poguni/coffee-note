import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { Dialog } from '../../components/Dialog/Dialog'
import ui from '../../components/ui.module.css'
import { download } from '../../lib/download'
import { supabase } from '../../lib/supabase'
import { useTheme } from '../../theme/ThemeContext'
import { BUCKET } from '../record/api'
import type { Photo } from '../record/types'
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  cardAlt,
  cardFileName,
  renderCard,
  type CardContent,
} from './card'
import styles from './ShareCardDialog.module.css'

/** 보기용 사진을 받아 엽니다. 너무 커서 못 여는 등 실패하면 작은 그림으로, 그것도 안 되면 null (사진 없는 카드) */
async function fetchPhoto(photo: Photo): Promise<ImageBitmap | null> {
  for (const path of [photo.storage_path, photo.thumb_path]) {
    try {
      const { data, error } = await supabase.storage.from(BUCKET).download(path)
      if (error) throw error
      return await createImageBitmap(data, { imageOrientation: 'from-image' })
    } catch (e) {
      console.warn('카드에 사진을 넣지 못했어요', e)
    }
  }
  return null
}

function BlobImage({ blob, alt }: { blob: Blob; alt: string }) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(blob)
    ref.current!.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return (
    <img ref={ref} className={styles.image} width={CARD_WIDTH} height={CARD_HEIGHT} alt={alt} />
  )
}

/** 공유 카드 만들기 (PRD A-06): 미리 보고 저장하거나 기기의 공유 창으로 보냅니다 */
export function ShareCardDialog({
  content,
  onClose,
}: {
  content: CardContent
  onClose: () => void
}) {
  const id = useId()
  const { theme } = useTheme()
  const cover = content.kind === 'drink' ? content.record.cover : null
  const [withPhoto, setWithPhoto] = useState(true)
  const [sharing, setSharing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const photo = withPhoto ? cover : null
  const contentId = content.kind === 'drink' ? content.record.id : content.recap.year
  const card = useQuery({
    queryKey: ['share-card', contentId, photo?.id, theme],
    // 창을 열 때마다 새로 그리고, 열어 둔 동안에는 다시 그리지 않습니다
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    // 카드는 기기 안에서 그리므로 인터넷이 없어도 만듭니다
    networkMode: 'always',
    queryFn: async () => {
      const image = photo && (await fetchPhoto(photo))
      const photoFailed = Boolean(photo) && !image
      const blob = await renderCard(content, image)
      return {
        photoFailed,
        file: new File([blob], cardFileName(content), { type: blob.type }),
      }
    },
  })
  const file = card.data?.file
  const canShare = Boolean(file && navigator.canShare?.({ files: [file] }))

  async function share() {
    setMessage(null)
    setSharing(true)
    try {
      await navigator.share({ files: [file!] })
    } catch (e) {
      // 공유 창을 그냥 닫은 것은 실패가 아닙니다
      if ((e as Error).name !== 'AbortError')
        setMessage('공유하지 못했어요. 이미지로 저장해서 보내 주세요.')
    } finally {
      setSharing(false)
    }
  }

  return (
    <Dialog labelledBy={id} onClose={onClose}>
      <div className={styles.box}>
        <h2 id={id} className={styles.title}>
          공유 카드
        </h2>
        <div className={styles.preview}>
          {file && <BlobImage blob={file} alt={cardAlt(content)} />}
          <p role="status" className={styles.status}>
            {card.isPending && '카드를 그리는 중…'}
          </p>
        </div>
        {card.isError && (
          <p className={ui.alert} role="alert">
            카드를 만들지 못했어요. 창을 닫고 다시 열어 주세요.
          </p>
        )}
        {card.data?.photoFailed && (
          <p className={ui.alert} role="alert">
            사진을 불러오지 못해 사진 없이 만들었어요. 잠시 뒤에 창을 다시 열어 보세요.
          </p>
        )}
        {message && (
          <p className={ui.alert} role="alert">
            {message}
          </p>
        )}
        {cover && (
          <label className={styles.option}>
            <input
              type="checkbox"
              checked={withPhoto}
              onChange={(e) => setWithPhoto(e.target.checked)}
            />
            사진 넣기
          </label>
        )}
        <div className={styles.actions}>
          <button type="button" className={ui.btnSecondary} onClick={onClose}>
            닫기
          </button>
          {canShare && (
            <button type="button" className={ui.btnSecondary} disabled={sharing} onClick={share}>
              공유하기
            </button>
          )}
          <button
            type="button"
            className={ui.btnPrimary}
            disabled={!file}
            onClick={() => file && download(file.name, file)}
          >
            이미지 저장
          </button>
        </div>
      </div>
    </Dialog>
  )
}

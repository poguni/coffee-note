import { useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Dialog } from '../../components/Dialog/Dialog'
import { TextField } from '../../components/TextField'
import ui from '../../components/ui.module.css'
import { type CollectionCafe, collectionsKey, saveCollectionCafes, searchCafes } from './api'
import { CafeName } from './CafeName'
import styles from './Collection.module.css'

/** 컬렉션에 담을 매장을 체크로 고르는 창. 체크를 풀면 컬렉션에서 뺍니다 */
export function CafesDialog({
  collectionId,
  members,
  cafes,
  onSaved,
  onClose,
}: {
  collectionId: string
  /** 지금 담긴 매장 id */
  members: string[]
  cafes: CollectionCafe[]
  onSaved: () => Promise<void>
  onClose: () => void
}) {
  const id = useId()
  const qc = useQueryClient()
  // 고르는 사이 목록을 다시 불러와도, 창을 연 때와 달라진 것만 저장합니다
  const [before] = useState(members)
  const [picked, setPicked] = useState(members)
  // 저장하다 실패한 매장: 일부는 이미 바뀌었을 수 있어 다음 저장 때 다시 보냅니다
  const [unsure, setUnsure] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const choices = cafes.filter((c) => c.visited || c.wish || before.includes(c.id))
  // 고르는 사이 지워진 매장은 세지도 저장하지도 않습니다
  const pickedCount = cafes.filter((c) => picked.includes(c.id)).length
  const shown = searchCafes(choices, query)

  async function save() {
    setBusy(true)
    setFailed(false)
    const changed = cafes
      .map((c) => c.id)
      .filter((c) => before.includes(c) !== picked.includes(c) || unsure.includes(c))
    try {
      await saveCollectionCafes(
        collectionId,
        changed.filter((c) => picked.includes(c)),
        changed.filter((c) => !picked.includes(c)),
      )
      await onSaved()
    } catch (e) {
      console.error(e)
      setUnsure(changed)
      void qc.invalidateQueries({ queryKey: collectionsKey })
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <Dialog labelledBy={id} onClose={() => !busy && onClose()}>
      <div className={styles.box}>
        <h2 id={id} className={styles.boxTitle}>
          매장 고르기
        </h2>
        {choices.length === 0 ? (
          <p className={ui.notice}>
            담을 매장이 아직 없어요. 한 잔을 기록하거나 가 보고 싶은 카페를 담으면 여기에 보여요.
          </p>
        ) : (
          <>
            <TextField
              label="매장 찾기"
              type="search"
              value={query}
              placeholder="매장 이름이나 지역"
              onChange={(e) => setQuery(e.target.value)}
            />
            <p role="status" className={ui.hint}>
              {shown.length === 0 ? '찾는 매장이 없음' : `${shown.length}곳`} · {pickedCount}곳 고름
            </p>
            <ul className={styles.list}>
              {shown.map((c) => (
                <li key={c.id}>
                  <label className={styles.choice}>
                    <input
                      type="checkbox"
                      checked={picked.includes(c.id)}
                      disabled={busy}
                      onChange={(e) =>
                        setPicked(
                          e.target.checked ? [...picked, c.id] : picked.filter((p) => p !== c.id),
                        )
                      }
                    />
                    <CafeName cafe={c} />
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className={styles.saveBar}>
          {failed && (
            <p className={ui.alert} role="alert">
              저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.
            </p>
          )}
          <div className={styles.boxActions}>
            <button type="button" className={ui.btnSecondary} disabled={busy} onClick={onClose}>
              취소
            </button>
            {choices.length > 0 && (
              <button
                type="button"
                className={ui.btnPrimary}
                disabled={busy}
                onClick={() => void save()}
              >
                {busy ? '저장하는 중…' : '저장'}
              </button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}

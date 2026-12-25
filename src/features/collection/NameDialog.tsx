import { useId, useState, type FormEvent } from 'react'
import { Dialog } from '../../components/Dialog/Dialog'
import { TextField } from '../../components/TextField'
import ui from '../../components/ui.module.css'
import styles from './Collection.module.css'

/** 컬렉션 이름을 적는 창 (만들기·이름 고치기) */
export function NameDialog({
  title,
  initial = '',
  submitLabel,
  onSave,
  onClose,
}: {
  title: string
  initial?: string
  submitLabel: string
  onSave: (name: string) => Promise<void>
  onClose: () => void
}) {
  const id = useId()
  const [name, setName] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) return setError('컬렉션 이름을 적어 주세요.')
    setBusy(true)
    setError(null)
    try {
      await onSave(name.trim())
    } catch (err) {
      console.error(err)
      setError('저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
      setBusy(false)
    }
  }

  return (
    <Dialog labelledBy={id} onClose={() => !busy && onClose()} size="compact">
      <form className={styles.box} noValidate onSubmit={(e) => void submit(e)}>
        <h2 id={id} className={styles.boxTitle}>
          {title}
        </h2>
        <TextField
          label="컬렉션 이름"
          value={name}
          maxLength={50}
          placeholder="예: 교토 카페 투어, 성수동"
          onChange={(e) => setName(e.target.value)}
        />
        {error && (
          <p className={ui.alert} role="alert">
            {error}
          </p>
        )}
        <div className={styles.boxActions}>
          <button type="button" className={ui.btnSecondary} disabled={busy} onClick={onClose}>
            취소
          </button>
          <button type="submit" className={ui.btnPrimary} disabled={busy}>
            {busy ? '저장하는 중…' : submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

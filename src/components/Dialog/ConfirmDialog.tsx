import { useId, useState } from 'react'
import ui from '../ui.module.css'
import { Dialog } from './Dialog'
import styles from './ConfirmDialog.module.css'

/** 지우기처럼 되돌릴 수 없는 일을 하기 전에 묻는 창 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => Promise<void>
  onClose: () => void
}) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  return (
    <Dialog labelledBy={id} onClose={() => !busy && onClose()} size="compact">
      <div className={styles.box}>
        <h2 id={id} className={styles.title}>
          {title}
        </h2>
        <p className={styles.message}>{message}</p>
        {error && (
          <p className={ui.alert} role="alert">
            처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={ui.btnSecondary} onClick={onClose} disabled={busy}>
            그만두기
          </button>
          <button
            type="button"
            className={ui.btnPrimary}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              setError(false)
              try {
                await onConfirm()
              } catch (e) {
                console.error(e)
                setError(true)
                setBusy(false)
              }
            }}
          >
            {busy ? '처리하는 중…' : confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

import ui from '../../components/ui.module.css'
import styles from './DraftNotice.module.css'

/** 임시 저장을 이어서 보여 줄 때의 안내와 버리기 버튼 */
export function DraftNotice({
  message,
  discardLabel,
  onDiscard,
  disabled,
}: {
  message: string
  discardLabel: string
  onDiscard: () => void
  disabled?: boolean
}) {
  return (
    <div className={`${ui.notice} ${styles.notice}`}>
      <p role="status" className={styles.message}>
        {message}
      </p>
      <button
        type="button"
        className={styles.discard}
        disabled={disabled}
        onClick={(e) => {
          // 버리면 이 안내가 사라지므로, 새로 열린 양식의 첫 칸으로 초점을 옮깁니다
          const area = e.currentTarget.closest('dialog, main')
          onDiscard()
          requestAnimationFrame(() => area?.querySelector('input')?.focus())
        }}
      >
        {discardLabel}
      </button>
    </div>
  )
}

import { useEffect, useRef, type ReactNode } from 'react'
import styles from './Dialog.module.css'

interface DialogProps {
  /** 제목 요소의 id (aria-labelledby) */
  labelledBy: string
  onClose: () => void
  children: ReactNode
  /** sheet: 모바일 전체 화면 / 데스크톱 가운데 큰 창, compact: 확인 창 */
  size?: 'sheet' | 'compact'
}

/**
 * 모달 대화상자. 브라우저의 <dialog>를 써서 포커스 가두기, Esc로 닫기, 뒤 화면 막기를 그대로 얻습니다.
 * 열리면 첫 입력 요소(없으면 대화상자)에 초점이 가고, 닫히면 연 버튼으로 돌아갑니다.
 */
export function Dialog({ labelledBy, onClose, children, size = 'sheet' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = document.activeElement as HTMLElement | null
    if (!dialog.open) dialog.showModal()
    const onCancel = (e: Event) => {
      e.preventDefault()
      closeRef.current()
    }
    dialog.addEventListener('cancel', onCancel)
    return () => {
      dialog.removeEventListener('cancel', onCancel)
      if (dialog.open) dialog.close()
      opener?.focus?.()
    }
  }, [])

  return (
    <dialog ref={ref} className={styles.dialog} data-size={size} aria-labelledby={labelledBy}>
      {children}
    </dialog>
  )
}

import { useCallback, useEffect, useRef } from 'react'
import { removeDraft, writeDraft } from '../../lib/drafts'

/** 입력을 멈추고 이만큼 지나면 기기에 저장합니다 */
const DELAY_MS = 400

/**
 * 쓰는 중인 값을 기기에 임시 저장합니다 (PRD R-06).
 * - 입력을 멈추면 저장하고, 화면을 떠나거나 앱이 뒤로 가면 기다리지 않고 바로 저장합니다.
 * - 처음 상태로 되돌렸으면(dirty가 false) 임시 저장을 지웁니다.
 * - key가 null이면 아무것도 하지 않습니다.
 * 돌려주는 함수는 임시 저장을 지우고, 그 뒤로는 더 저장하지 않습니다 (저장 성공·취소).
 */
export function useAutosave(key: string | null, value: unknown, dirty: boolean): () => void {
  const pending = useRef<(() => void) | null>(null)
  const closed = useRef(false)

  const flush = useCallback(() => {
    const work = pending.current
    pending.current = null
    if (work && !closed.current) work()
  }, [])

  useEffect(() => {
    if (!key) return
    pending.current = () => void (dirty ? writeDraft(key, value) : removeDraft(key))
    const t = setTimeout(flush, DELAY_MS)
    return () => clearTimeout(t)
  }, [key, value, dirty, flush])

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [flush])

  return useCallback(() => {
    closed.current = true
    pending.current = null
    if (key) void removeDraft(key)
  }, [key])
}

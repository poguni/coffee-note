import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import ui from '../../components/ui.module.css'
import { COUNTRY_LABELS } from './api'
import { readHereOn, turnOffHere, turnOnHere } from './hereCountry'
import styles from './SettingsPage.module.css'

/** 설정 › 현재 위치로 나라 고르기 */
export function HereCountryRow() {
  const qc = useQueryClient()
  const [on, setOn] = useState(readHereOn)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [denied, setDenied] = useState(false)

  async function toggle() {
    if (busy) return
    setMessage('')
    setDenied(false)
    if (on) {
      turnOffHere(qc)
      setOn(false)
      return
    }
    setBusy(true)
    const found = await turnOnHere(qc)
    setBusy(false)
    if (found === 'denied') return setDenied(true)
    setOn(true)
    setMessage(
      found === 'failed'
        ? '켰어요. 지금은 위치를 찾지 못해 기본 국가를 써요.'
        : found
          ? `켰어요. 지금 있는 나라는 ${COUNTRY_LABELS[found]}이에요.`
          : '켰어요. 지금은 한국·일본 밖이라 기본 국가를 써요.',
    )
  }

  return (
    <div className={styles.row}>
      <div>
        <span className={styles.rowTitle} id="here-label">
          현재 위치로 나라 고르기
        </span>
        <p className={styles.help} id="here-help">
          켜면 매장을 찾을 때 지금 있는 나라를 먼저 고르고, 일본에 있으면 지도도 일본 탭으로 열어요.
          이 기기에만 적용되고, 위치는 저장하지 않아요.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="here-label"
        aria-describedby="here-help"
        aria-disabled={busy}
        className={styles.switch}
        onClick={() => void toggle()}
      >
        <span className={styles.switchText}>{busy ? '확인 중…' : on ? '켜짐' : '꺼짐'}</span>
      </button>
      <div role="status">{message && <p className={ui.notice}>{message}</p>}</div>
      {denied && (
        <p className={ui.alert} role="alert">
          위치 사용이 꺼져 있어 켜지 못했어요. 브라우저 설정에서 이 사이트의 위치를 허용해 주세요.
        </p>
      )}
    </div>
  )
}

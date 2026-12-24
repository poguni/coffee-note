import { useState } from 'react'
import ui from '../../components/ui.module.css'
import { todayISO } from '../../lib/dates'
import styles from '../settings/SettingsPage.module.css'
import { backupRecords, fetchBackup, toCsv } from './backup'

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  // 브라우저가 파일을 읽기 시작한 뒤에 놓아 줍니다
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** 설정 › 데이터 내보내기 (PRD B-04): 표 계산 프로그램용 CSV, 전체 백업용 JSON */
export function ExportSection({ userId }: { userId: string }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  async function run(format: 'csv' | 'json') {
    setBusy(true)
    setMessage(null)
    try {
      const backup = await fetchBackup(userId)
      const name = `coffee-note-${todayISO()}.${format}`
      let count = backup.cn_drinks.length
      if (format === 'csv') {
        const records = backupRecords(backup)
        count = records.length
        download(name, 'text/csv;charset=utf-8', toCsv(records))
      } else download(name, 'application/json', JSON.stringify(backup, null, 2))
      setMessage({ text: `${count}잔의 기록을 ${name} 파일로 만들었어요.` })
    } catch (e) {
      console.warn('데이터를 내보내지 못했어요', e)
      setMessage({
        text: '내보내지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={`${ui.panel} ${styles.section}`} aria-labelledby="export-title">
      <h2 id="export-title" className={styles.sectionTitle}>
        데이터 내보내기
      </h2>
      <p className={styles.help}>
        내 커피 기록만 파일로 받아요. 여행 수첩 데이터와 사진 파일은 들어 있지 않아요.
      </p>
      <div className={styles.row}>
        <div>
          <span className={styles.rowTitle}>CSV</span>
          <p className={styles.help} id="export-csv">
            한 잔이 한 줄인 표예요. 엑셀이나 구글 시트에서 열어요.
          </p>
        </div>
        <button
          type="button"
          className={ui.btnSecondary}
          aria-describedby="export-csv"
          disabled={busy}
          onClick={() => run('csv')}
        >
          CSV로 받기
        </button>
      </div>
      <div className={styles.row}>
        <div>
          <span className={styles.rowTitle}>JSON</span>
          <p className={styles.help} id="export-json">
            가 보고 싶은 카페와 사진 정보(촬영 시각·위치)까지 모두 담은 백업이에요. 구글에서 찾은
            매장의 좌표는 약관에 따라 빠져요.
          </p>
        </div>
        <button
          type="button"
          className={ui.btnSecondary}
          aria-describedby="export-json"
          disabled={busy}
          onClick={() => run('json')}
        >
          JSON으로 받기
        </button>
      </div>
      <div role="status">
        {(busy || (message && !message.error)) && (
          <p className={ui.notice}>{busy ? '파일을 만드는 중…' : message?.text}</p>
        )}
      </div>
      {message?.error && (
        <p className={ui.alert} role="alert">
          {message.text}
        </p>
      )}
    </section>
  )
}

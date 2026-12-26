import { useState } from 'react'
import ui from '../../components/ui.module.css'
import { todayISO } from '../../lib/dates'
import { download } from '../../lib/download'
import styles from '../settings/SettingsPage.module.css'
import { backupRecords, fetchBackup, toCsv } from './backup'
import { zipBackup } from './photoFiles'
import { ZipTooBigError } from './zip'

/** 파일 크기를 MB로 (작아도 0.1MB) */
const megabytes = (bytes: number) => `${Math.max(0.1, bytes / 1024 / 1024).toFixed(1)}MB`

/** 설정 › 데이터 내보내기 (PRD B-04): 표 계산 프로그램용 CSV, 전체 백업용 JSON, 사진까지 담은 ZIP */
export function ExportSection({ userId }: { userId: string }) {
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  async function run(format: 'csv' | 'json' | 'zip') {
    setBusy(true)
    setMessage(null)
    try {
      const backup = await fetchBackup(userId)
      const name = `coffee-note-${todayISO()}.${format}`
      if (format === 'zip') {
        const { blob, photos, lost, lostThumbs } = await zipBackup(backup, userId, (done, total) =>
          setProgress(`사진 ${total}장 중 ${done}장`),
        )
        download(name, blob)
        setMessage({
          text:
            `${backup.cn_drinks.length}잔의 기록과 사진 ${photos}장을 ${name} 파일(${megabytes(blob.size)})로 만들었어요.` +
            (lost > 0 ? ` 사진 ${lost}장은 서버에 파일이 없어 담지 못했어요.` : '') +
            (lostThumbs > 0
              ? ` 사진 ${lostThumbs}장은 목록에 보이는 작은 사진이 서버에 없어 원래 사진만 담았어요.`
              : ''),
        })
        return
      }
      let count = backup.cn_drinks.length
      if (format === 'csv') {
        const records = backupRecords(backup)
        count = records.length
        download(name, new Blob([toCsv(records)], { type: 'text/csv;charset=utf-8' }))
      } else
        download(name, new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
      setMessage({ text: `${count}잔의 기록을 ${name} 파일로 만들었어요.` })
    } catch (e) {
      console.warn('데이터를 내보내지 못했어요', e)
      setMessage({
        text:
          e instanceof ZipTooBigError
            ? '사진이 4GB를 넘어 파일 하나에 담을 수 없어요. JSON으로 받아 주세요.'
            : '내보내지 못했어요. 인터넷 연결과 로그인을 확인하고 다시 시도해 주세요.',
        error: true,
      })
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  return (
    <section className={`${ui.panel} ${styles.section}`} aria-labelledby="export-title">
      <h2 id="export-title" className={styles.sectionTitle}>
        데이터 내보내기
      </h2>
      <p className={styles.help}>
        내 커피 기록만 파일로 받아요. 여행 수첩 데이터는 들어 있지 않아요.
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
            가 보고 싶은 카페, 지역 컬렉션, 산 원두, 사진 정보(촬영 시각·위치)까지 모두 담은
            백업이에요. 사진 파일은 없고, 구글에서 찾은 매장의 좌표는 약관에 따라 빠져요.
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
      <div className={styles.row}>
        <div>
          <span className={styles.rowTitle}>사진까지 모두 (ZIP)</span>
          <p className={styles.help} id="export-zip">
            JSON 백업과 사진 파일을 하나로 묶어요. 사진이 많으면 오래 걸리고 데이터를 많이 쓰니
            와이파이에서 받으세요.
          </p>
        </div>
        <button
          type="button"
          className={ui.btnSecondary}
          aria-describedby="export-zip"
          disabled={busy}
          onClick={() => run('zip')}
        >
          사진까지 받기
        </button>
      </div>
      <div role="status">
        {(busy || (message && !message.error)) && (
          <p className={ui.notice}>
            {busy
              ? `파일을 만드는 중…${progress && ' 끝날 때까지 이 화면을 열어 두세요.'}`
              : message?.text}
            {/* 화면 낭독기가 한 장마다 읽지 않게 합니다 */}
            {progress && <span aria-hidden="true"> {progress}</span>}
          </p>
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

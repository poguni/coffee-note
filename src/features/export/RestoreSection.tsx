import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import ui from '../../components/ui.module.css'
import styles from '../settings/SettingsPage.module.css'
import {
  type BackupFile,
  openBackup,
  previewRestore,
  restoreBackup,
  RestoreError,
  type RestorePlan,
} from './restore'

/** 더할 것의 이름과 수 (없는 것은 뺌) */
function planText(plan: RestorePlan, filledPhotos: number): string {
  const counts: [string, number, string][] = [
    ['기록', plan.cn_drinks.length, '잔'],
    ['방문', plan.cn_drinks.length ? 0 : plan.cn_visits.length, '번'],
    ['매장', plan.cn_cafes.length, '곳'],
    ['원두', plan.cn_beans.length, '개'],
    ['산 원두', plan.cn_bean_purchases.length, '개'],
    ['컬렉션', plan.cn_collections.length, '개'],
    ['컬렉션에 담은 매장', plan.cn_collection_cafes.length, '곳'],
    ['사진', plan.cn_photos.length, '장'],
    ['파일이 사라진 사진의 파일', filledPhotos, '장'],
  ]
  return counts
    .filter(([, n]) => n > 0)
    .map(([name, n, unit]) => `${name} ${n}${unit}`)
    .join(', ')
}

/** 설정 › 백업 불러오기: 백업(JSON, 사진까지 담은 ZIP)에서 지금 없는 것만 더합니다 */
export function RestoreSection({ userId }: { userId: string }) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const [progress, setProgress] = useState('')
  const [ready, setReady] = useState<{ file: BackupFile; text: string } | null>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const pickRef = useRef<HTMLButtonElement>(null)

  async function run(label: string, work: () => Promise<void>, failText: string) {
    setBusy(label)
    setMessage(null)
    try {
      await work()
    } catch (e) {
      const known = e instanceof RestoreError
      if (!known) console.warn('백업을 불러오지 못했어요', e)
      setMessage({ text: known ? e.message : failText, error: true })
    } finally {
      setBusy(null)
      setProgress('')
    }
  }

  function check(picked: File) {
    setReady(null)
    void run(
      '백업 파일을 살펴보는 중…',
      async () => {
        const file = await openBackup(picked)
        const { plan, brokenPhotos } = await previewRestore(file, userId)
        if (brokenPhotos === 0 && Object.values(plan).every((rows) => rows.length === 0))
          setMessage({ text: '백업에서 더할 수 있는 기록이 없어요.' })
        else setReady({ file, text: planText(plan, brokenPhotos) })
      },
      '지금 기록과 견주지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요.',
    )
  }

  function restore(file: BackupFile) {
    pickRef.current?.focus()
    void run(
      '불러오는 중이에요. 끝날 때까지 이 화면을 열어 두세요…',
      async () => {
        try {
          const done = await restoreBackup(file, userId, (n, total) =>
            setProgress(`사진 ${total}장 중 ${n}장`),
          )
          const added = planText(done.added, done.fixedPhotos)
          setReady(null)
          setMessage({
            text: [
              added ? `불러왔어요: ${added}.` : '불러온 기록이 없어요.',
              done.lostPhotos > 0 &&
                `사진 ${done.lostPhotos}장은 파일이 없거나 망가져 되살리지 못했어요.`,
              done.failedCafes > 0 &&
                `일본 매장 ${done.failedCafes}곳과 그곳의 기록은 위치를 받지 못해 빠졌어요. 잠시 뒤에 같은 파일을 다시 불러오면 이어서 들어가요.`,
            ]
              .filter(Boolean)
              .join(' '),
          })
        } catch (e) {
          // 일부가 들어갔을 수 있어 미리 보여 준 수는 지웁니다
          setReady({ file, text: '' })
          throw e
        } finally {
          // 중간에 멈췄어도 이미 들어간 기록이 보이게 합니다
          void qc.invalidateQueries()
        }
      },
      '불러오다가 멈췄어요. 이미 들어간 기록은 그대로 있어요. 인터넷 연결을 확인하고 다시 불러오면 나머지만 이어서 들어가요.',
    )
  }

  return (
    <section className={`${ui.panel} ${styles.section}`} aria-labelledby="restore-title">
      <h2 id="restore-title" className={styles.sectionTitle}>
        백업 불러오기
      </h2>
      <div className={styles.row}>
        <p className={styles.help} id="restore-help">
          JSON이나 ZIP으로 받은 백업에서 지금 없는 기록만 더해요. 있는 기록은 바꾸거나 지우지
          않아요. 백업한 뒤에 지운 기록도 다시 들어와요.
        </p>
        <button
          ref={pickRef}
          type="button"
          className={ui.btnSecondary}
          aria-describedby="restore-help"
          aria-disabled={busy !== null}
          onClick={() => !busy && fileRef.current?.click()}
        >
          백업 파일 고르기
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.zip,application/json,application/zip"
          hidden
          aria-label="백업 파일"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) check(file)
          }}
        />
      </div>
      <div role="status">
        {busy ? (
          <p className={ui.notice}>
            {busy}
            {/* 화면 낭독기가 한 장마다 읽지 않게 합니다 */}
            {progress && <span aria-hidden="true"> {progress}</span>}
          </p>
        ) : message && !message.error ? (
          <p className={ui.notice}>{message.text}</p>
        ) : (
          ready?.text && (
            <p className={ui.notice}>
              더할 것: {ready.text}. 되살린 기록의 번호는 새로 매겨져요.
              {ready.file.files.size === 0 && ' 사진은 서버에 파일이 남아 있는 것만 되살려요.'}
            </p>
          )
        )}
      </div>
      {message?.error && (
        <p className={ui.alert} role="alert">
          {message.text}
        </p>
      )}
      {ready && !busy && (
        <div className={styles.row}>
          <button
            type="button"
            className={ui.btnSecondary}
            onClick={() => {
              setReady(null)
              setMessage(null)
              pickRef.current?.focus()
            }}
          >
            취소
          </button>
          <button type="button" className={ui.btnPrimary} onClick={() => restore(ready.file)}>
            불러오기
          </button>
        </div>
      )}
    </section>
  )
}

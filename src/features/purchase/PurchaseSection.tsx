import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../../components/Dialog/ConfirmDialog'
import ui from '../../components/ui.module.css'
import { currencyFor } from '../../content/options'
import { todayISO } from '../../lib/dates'
import cafeStyles from '../cafe/CafePage.module.css'
import type { Cafe } from '../record/types'
import {
  deletePurchase,
  type Purchase,
  type PurchaseInput,
  purchasesKey,
  savePurchase,
  toInput,
  usePurchases,
} from './api'
import styles from './Purchase.module.css'
import { PurchaseText } from './PurchaseText'

/** 매장 상세 › 여기서 산 원두 (PRD R-08): 적기, 고치기, 지우기 */
export function PurchaseSection({ cafe }: { cafe: Cafe }) {
  const id = useId()
  const qc = useQueryClient()
  const purchases = usePurchases()
  /** 쓰는 중인 기록. 목록을 다시 불러와도 양식이 그대로이게 기록째 둡니다 */
  const [editing, setEditing] = useState<Purchase | 'new' | null>(null)
  const [removing, setRemoving] = useState<Purchase | null>(null)
  const [message, setMessage] = useState('')
  const addButton = useRef<HTMLButtonElement>(null)
  const lastEdited = useRef<string | null>(null)
  const wasOpen = useRef(false)
  const open = editing !== null || removing !== null

  // 양식이나 지운 줄과 함께 초점을 잃었으면 고치던 줄의 버튼으로, 없으면 적기 버튼으로 돌려줍니다
  useEffect(() => {
    if (!open && wasOpen.current && document.activeElement === document.body)
      (document.getElementById(`${id}-edit-${lastEdited.current}`) ?? addButton.current)?.focus()
    wasOpen.current = open
  }, [open, id])

  const start = (target: Purchase | 'new') => {
    lastEdited.current = target === 'new' ? null : target.id
    setMessage('')
    setEditing(target)
  }
  const editingId = editing === null || editing === 'new' ? null : editing.id
  const mine = purchases.data?.filter((p) => p.cafe.id === cafe.id) ?? []

  return (
    <section aria-labelledby={`${id}-title`} className={`${ui.panel} ${cafeStyles.notes}`}>
      <h2 id={`${id}-title`} className={cafeStyles.sectionTitle}>
        여기서 산 원두
      </h2>
      {purchases.isPending ? (
        <p role="status">구매 기록을 불러오는 중…</p>
      ) : purchases.isError && !purchases.data ? (
        <p className={ui.alert} role="alert">
          구매 기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
        </p>
      ) : (
        <>
          {mine.length === 0 && editing === null && (
            <p className={cafeStyles.saveMsg}>원두를 샀다면 가격과 로스팅 날짜를 적어 두세요.</p>
          )}
          {mine.length > 0 && (
            <ul className={styles.list}>
              {/* 고치는 기록은 목록 아래 양식에 보입니다 */}
              {mine
                .filter((p) => p.id !== editingId)
                .map((p) => (
                  <li key={p.id} className={styles.item}>
                    <PurchaseText purchase={p} />
                    {/* 쓰던 내용이 사라지지 않게, 한 번에 하나만 고칩니다 */}
                    {editing === null && (
                      <div className={styles.actions}>
                        <button
                          id={`${id}-edit-${p.id}`}
                          type="button"
                          className={ui.btnSecondary}
                          aria-label={`${p.name} 고치기`}
                          onClick={() => start(p)}
                        >
                          고치기
                        </button>
                        <button
                          type="button"
                          className={ui.btnSecondary}
                          aria-label={`${p.name} 지우기`}
                          onClick={() => {
                            lastEdited.current = null
                            setMessage('')
                            setRemoving(p)
                          }}
                        >
                          지우기
                        </button>
                      </div>
                    )}
                  </li>
                ))}
            </ul>
          )}
          {editing !== null && (
            <PurchaseForm
              cafe={cafe}
              purchase={editing === 'new' ? null : editing}
              onClose={(saved) => {
                setEditing(null)
                if (saved)
                  setMessage(editing === 'new' ? '산 원두를 적었어요.' : '구매 기록을 고쳤어요.')
              }}
            />
          )}
          <div className={cafeStyles.saveRow}>
            {editing === null && (
              <button
                ref={addButton}
                type="button"
                className={ui.btnSecondary}
                onClick={() => start('new')}
              >
                산 원두 적기
              </button>
            )}
            <p role="status" className={cafeStyles.saveMsg}>
              {message}
            </p>
          </div>
        </>
      )}
      {removing && (
        <ConfirmDialog
          title="구매 기록을 지울까요?"
          message={`‘${removing.name}’ 구매 기록을 지웁니다. 되돌릴 수 없어요.`}
          confirmLabel="지우기"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await deletePurchase(removing.id)
            await qc.invalidateQueries({ queryKey: purchasesKey })
            setMessage('구매 기록을 지웠어요.')
            setRemoving(null)
          }}
        />
      )}
    </section>
  )
}

const ERRORS = {
  name: '원두 이름을 적어 주세요.',
  date: '구매일을 오늘까지의 날짜로 골라 주세요.',
  roasted: '로스팅 날짜를 오늘까지의 날짜로 고르거나 비워 주세요.',
  gone: '다른 곳에서 이미 지운 기록이에요. 취소하고 새로 적어 주세요.',
  save: '저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
}

function PurchaseForm({
  cafe,
  purchase,
  onClose,
}: {
  cafe: Cafe
  purchase: Purchase | null
  onClose: (saved: boolean) => void
}) {
  const id = useId()
  const qc = useQueryClient()
  const nameRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const roastedRef = useRef<HTMLInputElement>(null)
  const [input, setInput] = useState(() => toInput(purchase))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<keyof typeof ERRORS | null>(null)

  useEffect(() => nameRef.current?.focus(), [])

  const set = (patch: Partial<PurchaseInput>) => {
    setError(null)
    setInput((prev) => ({ ...prev, ...patch }))
  }
  const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!input.name.trim()) {
      setError('name')
      nameRef.current?.focus()
      return
    }
    // 날짜를 쓰다 말았거나(값이 비어 옴) 오늘보다 뒤면 칸의 검사에 걸립니다
    if (!dateRef.current?.validity.valid) {
      setError('date')
      dateRef.current?.focus()
      return
    }
    if (!roastedRef.current?.validity.valid) {
      setError('roasted')
      roastedRef.current?.focus()
      return
    }
    setSaving(true)
    setError(null)
    try {
      if ((await savePurchase(cafe, purchase?.id ?? null, input)) === 'gone') {
        setError('gone')
        setSaving(false)
        void qc.invalidateQueries({ queryKey: purchasesKey })
        return
      }
    } catch (err) {
      console.error(err)
      setError('save')
      setSaving(false)
      return
    }
    await qc.invalidateQueries({ queryKey: purchasesKey })
    onClose(true)
  }

  return (
    <form
      className={cafeStyles.notes}
      aria-label={purchase ? '구매 기록 고치기' : '산 원두 적기'}
      aria-busy={saving}
      noValidate
      onSubmit={(e) => void submit(e)}
    >
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-name`}>
          원두 이름
        </label>
        <input
          ref={nameRef}
          id={`${id}-name`}
          className={ui.input}
          value={input.name}
          maxLength={100}
          placeholder="예: 에티오피아 구지"
          aria-invalid={error === 'name' || undefined}
          aria-describedby={error === 'name' ? `${id}-error` : undefined}
          onChange={(e) => set({ name: e.target.value })}
        />
      </div>
      <div className={styles.grid}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-date`}>
            구매일
          </label>
          <input
            ref={dateRef}
            id={`${id}-date`}
            type="date"
            className={ui.input}
            value={input.purchasedOn}
            max={todayISO()}
            required
            aria-invalid={error === 'date' || undefined}
            aria-describedby={error === 'date' ? `${id}-error` : undefined}
            onChange={(e) => set({ purchasedOn: e.target.value })}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-roasted`}>
            로스팅 날짜 (선택)
          </label>
          <input
            ref={roastedRef}
            id={`${id}-roasted`}
            type="date"
            className={ui.input}
            value={input.roastedOn}
            max={todayISO()}
            aria-invalid={error === 'roasted' || undefined}
            aria-describedby={error === 'roasted' ? `${id}-error` : undefined}
            onChange={(e) => set({ roastedOn: e.target.value })}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-price`}>
            가격 ({currencyFor(cafe.country).label}, 선택)
          </label>
          <input
            id={`${id}-price`}
            className={ui.input}
            inputMode="numeric"
            value={input.price}
            onChange={(e) => set({ price: digits(e.target.value, 9) })}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-weight`}>
            용량 (g, 선택)
          </label>
          <input
            id={`${id}-weight`}
            className={ui.input}
            inputMode="numeric"
            value={input.weight}
            onChange={(e) => set({ weight: digits(e.target.value, 5) })}
          />
        </div>
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-memo`}>
          메모 (선택)
        </label>
        <textarea
          id={`${id}-memo`}
          className={`${ui.input} ${cafeStyles.memo}`}
          value={input.memo}
          maxLength={500}
          rows={2}
          placeholder="예: 핸드드립용, 15g에 물 240g 추천"
          onChange={(e) => set({ memo: e.target.value })}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className={ui.alert} role="alert">
          {ERRORS[error]}
        </p>
      )}
      <div className={cafeStyles.saveRow}>
        <button type="submit" className={ui.btnPrimary} disabled={saving}>
          {saving ? '저장하는 중…' : '구매 기록 저장'}
        </button>
        <button
          type="button"
          className={ui.btnSecondary}
          disabled={saving}
          onClick={() => onClose(false)}
        >
          취소
        </button>
      </div>
    </form>
  )
}

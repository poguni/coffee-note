import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { jaLang, mapAppLink } from '../../lib/places'
import type { WishPatch } from '../map/api'
import type { MapPlace } from '../map/places'
import { parseRating } from './order'
import { wishArea } from './regions'
import styles from './WishlistPage.module.css'

/** 가 보고 싶은 카페 한 줄: 순서 손잡이, 이름과 별점, 주소, 다녀온 표시 */
export function WishItem({
  place,
  offset,
  dragging,
  onDragStart,
  onStep,
  onSave,
  onRemove,
}: {
  place: MapPlace
  offset: number | undefined
  dragging: boolean
  onDragStart: (e: PointerEvent<HTMLElement>) => void
  /** 키보드로 한 칸 위(-1)·아래(1)로 */
  onStep: (step: 1 | -1) => void
  /** 저장하지 못하면 false */
  onSave: (patch: WishPatch) => Promise<boolean>
  onRemove: () => void
}) {
  const { cafe, wishRating, wishVisited } = place
  const open = mapAppLink(cafe)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const rateButton = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  useEffect(() => {
    if (!editing && wasEditing.current && document.activeElement === document.body)
      rateButton.current?.focus()
    wasEditing.current = editing
  }, [editing])
  const sub = [cafe.name_alias, wishArea(cafe)].filter(Boolean).join(' · ')

  return (
    <li
      className={styles.item}
      data-dragging={dragging || undefined}
      data-visited={wishVisited || undefined}
      style={offset === undefined ? undefined : { transform: `translateY(${offset}px)` }}
    >
      <button
        type="button"
        className={styles.handle}
        aria-label={`${cafe.name} 순서 바꾸기`}
        aria-describedby="wish-order-help"
        data-wish-handle={cafe.id}
        onPointerDown={onDragStart}
        onKeyDown={(e: KeyboardEvent) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
          e.preventDefault()
          onStep(e.key === 'ArrowUp' ? -1 : 1)
        }}
      >
        <Icon name="grip" size={20} />
      </button>
      <div className={styles.itemText}>
        <div className={styles.nameRow}>
          <h2 className={styles.itemName} lang={jaLang(cafe.name)}>
            {cafe.name}
          </h2>
          {editing ? (
            <RatingForm
              name={cafe.name}
              rating={wishRating}
              onSave={(wish_rating) => onSave({ wish_rating })}
              onClose={() => setEditing(false)}
            />
          ) : (
            <button
              ref={rateButton}
              type="button"
              className={wishRating === null ? styles.rateEmpty : styles.rating}
              aria-label={
                wishRating === null
                  ? `${cafe.name} 별점 넣기`
                  : `${cafe.name} 별점 ${wishRating.toFixed(1)} 고치기`
              }
              onClick={() => setEditing(true)}
            >
              {wishRating === null ? '별점 넣기' : wishRating.toFixed(1)}
            </button>
          )}
        </div>
        {sub && <p className={styles.itemSub}>{sub}</p>}
      </div>
      <div className={styles.itemActions}>
        <a className={ui.btnSecondary} href={open.href} target="_blank" rel="noreferrer">
          {open.label}
        </a>
        <button
          type="button"
          className={`${ui.btnSecondary} ${styles.visited}`}
          aria-pressed={wishVisited}
          aria-label={`다녀왔어요, ${cafe.name}`}
          aria-disabled={saving || undefined}
          onClick={async () => {
            if (saving) return
            setSaving(true)
            await onSave({ wish_visited: !wishVisited })
            setSaving(false)
          }}
        >
          {wishVisited && <Icon name="check" size={16} strokeWidth={2.4} />}
          다녀왔어요
        </button>
        <Link className={ui.btnPrimary} to={`/new?cafe=${cafe.id}`}>
          기록 남기기
        </Link>
      </div>
      <button
        type="button"
        className={styles.remove}
        aria-label={`${cafe.name} 빼기`}
        onClick={onRemove}
      >
        <Icon name="close" size={18} />
      </button>
    </li>
  )
}

function RatingForm({
  name,
  rating,
  onSave,
  onClose,
}: {
  name: string
  rating: number | null
  onSave: (rating: number | null) => Promise<boolean>
  onClose: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(rating?.toFixed(1) ?? '')
  const [saving, setSaving] = useState(false)
  const [invalid, setInvalid] = useState(false)
  useEffect(() => input.current?.select(), [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    const value = parseRating(text)
    if (value === undefined) {
      setInvalid(true)
      input.current?.focus()
      return
    }
    setSaving(true)
    // 저장하지 못하면 화면 위에 알리고, 적은 값은 그대로 둡니다 (별점 필터에 맞지 않아 줄이 사라졌으면 닫힘)
    if (await onSave(value)) onClose()
    else setSaving(false)
  }

  return (
    <form className={styles.rateForm} onSubmit={(e) => void submit(e)}>
      <input
        ref={input}
        className={`${ui.input} ${styles.rateInput}`}
        aria-label={`${name} 별점 (0~5)`}
        aria-invalid={invalid || undefined}
        inputMode="decimal"
        placeholder="4.7"
        maxLength={5}
        value={text}
        onChange={(e) => {
          setInvalid(false)
          setText(e.target.value)
        }}
        onKeyDown={(e) => e.key === 'Escape' && !saving && onClose()}
      />
      <button type="submit" className={ui.btnPrimary} aria-disabled={saving || undefined}>
        저장
      </button>
      <button type="button" className={ui.btnSecondary} disabled={saving} onClick={onClose}>
        취소
      </button>
      {invalid && (
        <p className={`${ui.alert} ${styles.rateError}`} role="alert">
          0부터 5까지, 소수 한 자리로 적어 주세요. 비우고 저장하면 별점을 지워요.
        </p>
      )}
    </form>
  )
}

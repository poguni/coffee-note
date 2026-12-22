import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmDialog } from '../../components/Dialog/ConfirmDialog'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { jaLang, mapAppLink } from '../../lib/places'
import { mapKeys, removeWishlist, saveWishlist, useMapPlaces } from '../map/api'
import type { MapPlace } from '../map/places'
import { recordKeys } from '../record/api'
import { CafePicker } from '../record/CafePicker'
import type { CafeChoice } from '../record/types'
import { COUNTRY_LABELS } from '../settings/api'
import { groupWishes } from './group'
import styles from './WishlistPage.module.css'

const SAVED_MESSAGE = {
  saved: (name: string) => `‘${name}’을(를) 가 보고 싶은 곳에 담았어요.`,
  already: (name: string) => `‘${name}’은(는) 이미 담아 둔 곳이에요.`,
  visited: (name: string) => `‘${name}’은(는) 이미 다녀온 매장이에요. 지도에서 볼 수 있어요.`,
}

function choiceName(choice: CafeChoice): string {
  if (choice.kind === 'existing') return choice.cafe.name
  if (choice.kind === 'place') return choice.place.name
  return choice.name
}

/**
 * 가 보고 싶은 카페 (M-06, 구현 계획 3-6): 매장 찾기로 담고, 나라·도시별로 봅니다.
 * 그 매장에 방문 기록을 남기면 목록에서 저절로 빠집니다 (DB 트리거).
 */
export function WishlistPage() {
  const qc = useQueryClient()
  const places = useMapPlaces()
  const [picking, setPicking] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const [removing, setRemoving] = useState<MapPlace | null>(null)
  const groups = groupWishes(places.data ?? [])

  async function add(choice: CafeChoice) {
    setPicking(false)
    setMessage(null)
    const name = choiceName(choice)
    try {
      const result = await saveWishlist(choice)
      setMessage({ text: SAVED_MESSAGE[result](name) })
      await qc.invalidateQueries({ queryKey: mapKeys.places })
      void qc.invalidateQueries({ queryKey: recordKeys.cafes })
    } catch (e) {
      console.error(e)
      setMessage({ text: '담지 못했어요. 잠시 뒤에 다시 시도해 주세요.', error: true })
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>WISHLIST</p>
          <h1 className={styles.title}>가 보고 싶은 카페</h1>
        </div>
        <button type="button" className={ui.btnPrimary} onClick={() => setPicking(true)}>
          <Icon name="plus" size={18} strokeWidth={2.2} />
          매장 찾아 담기
        </button>
      </header>

      <p
        role={message?.error ? 'alert' : 'status'}
        className={message?.error ? ui.alert : styles.message}
      >
        {message?.text}
      </p>

      {places.isPending ? (
        <p role="status">목록을 불러오는 중…</p>
      ) : places.isError ? (
        <p className={ui.alert} role="alert">
          목록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
        </p>
      ) : groups.length === 0 ? (
        <section className={`${ui.panel} ${styles.empty}`}>
          <h2 className={styles.emptyTitle}>아직 담아 둔 카페가 없어요</h2>
          <p>
            여행 전에 가 보고 싶은 카페를 담아 두면 지도에 점선 핀으로 보여요. 다녀와서 기록을
            남기면 목록에서 저절로 빠져요.
          </p>
        </section>
      ) : (
        groups.map((g) => (
          <section key={g.country} aria-labelledby={`wish-${g.country}`} className={styles.country}>
            <h2 id={`wish-${g.country}`} className={styles.countryTitle}>
              {COUNTRY_LABELS[g.country]}
              <span className={styles.count}>
                {g.cities.reduce((n, c) => n + c.places.length, 0)}곳
              </span>
            </h2>
            {g.cities.map((c) => (
              <div key={c.city} className={styles.city}>
                <h3 className={styles.cityTitle}>{c.city}</h3>
                <ul className={styles.list}>
                  {c.places.map((p) => (
                    <WishItem key={p.cafe.id} place={p} onRemove={() => setRemoving(p)} />
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))
      )}

      {picking && (
        <CafePicker
          purpose="wishlist"
          onPick={(c) => void add(c)}
          onClose={() => setPicking(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="가 보고 싶은 곳에서 뺄까요?"
          message={`‘${removing.cafe.name}’을(를) 목록과 지도에서 뺍니다.`}
          confirmLabel="빼기"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await removeWishlist(removing.cafe.id)
            await qc.invalidateQueries({ queryKey: mapKeys.places })
            void qc.invalidateQueries({ queryKey: recordKeys.cafes })
            setMessage({ text: `‘${removing.cafe.name}’을(를) 뺐어요.` })
            setRemoving(null)
          }}
        />
      )}
    </div>
  )
}

function WishItem({ place, onRemove }: { place: MapPlace; onRemove: () => void }) {
  const { cafe } = place
  const open = mapAppLink(cafe)
  return (
    <li className={styles.item}>
      <div className={styles.itemText}>
        <p className={styles.itemName} lang={jaLang(cafe.name)}>
          {cafe.name}
        </p>
        {(cafe.name_alias || cafe.district) && (
          <p className={styles.itemSub}>
            {[cafe.name_alias, cafe.district].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
      <div className={styles.itemActions}>
        <a className={ui.btnSecondary} href={open.href} target="_blank" rel="noreferrer">
          {open.label}
        </a>
        <Link className={ui.btnPrimary} to={`/new?cafe=${cafe.id}`}>
          기록 남기기
        </Link>
        <button
          type="button"
          className={styles.remove}
          aria-label={`${cafe.name} 빼기`}
          onClick={onRemove}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
    </li>
  )
}

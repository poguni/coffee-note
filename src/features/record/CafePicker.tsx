import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { Dialog } from '../../components/Dialog/Dialog'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { PlaceSearchError, searchPlaces } from '../../lib/places'
import { useMyCafes } from './api'
import styles from './CafePicker.module.css'
import { PinPicker } from './PinPicker'
import type { CafeChoice } from './types'

/** 입력을 멈추고 이만큼 지나면 검색합니다 (호출량 절약, 구현 계획 4.6) */
const DEBOUNCE_MS = 400

function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

/**
 * 매장 찾기 (PRD 7.3, 구현 계획 1-2): 카카오 장소 검색, 저장해 둔 매장, 지도에서 직접 위치 지정.
 * 일본 매장 검색(구글)은 M3에서 국가 선택과 함께 더합니다.
 */
export function CafePicker({
  onPick,
  onClose,
}: {
  onPick: (choice: CafeChoice) => void
  onClose: () => void
}) {
  const titleId = useId()
  const [view, setView] = useState<'search' | 'pin'>('search')
  const [query, setQuery] = useState('')
  const [submitted, setSubmitted] = useState('')
  const debounced = useDebounced(query.trim(), DEBOUNCE_MS)
  const q = submitted === query.trim() ? submitted : debounced
  const mine = useMyCafes()
  const search = useQuery({
    queryKey: ['places', 'KR', q],
    queryFn: () => searchPlaces('KR', q),
    enabled: q.length > 0,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })

  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <div className={styles.wrap}>
        <header className={styles.header}>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="매장 찾기 닫기"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
          <h2 id={titleId} className={styles.title}>
            {view === 'pin' ? '지도에서 위치 지정' : '매장 찾기'}
          </h2>
        </header>

        {view === 'pin' ? (
          <PinPicker onPick={onPick} onBack={() => setView('search')} />
        ) : (
          <>
            <form
              className={styles.searchRow}
              role="search"
              onSubmit={(e) => {
                e.preventDefault()
                setSubmitted(query.trim())
              }}
            >
              <label className="sr-only" htmlFor={`${titleId}-q`}>
                매장 이름이나 동네
              </label>
              <input
                id={`${titleId}-q`}
                className={ui.input}
                type="search"
                placeholder="매장 이름이나 동네 (예: 성수 카페)"
                autoComplete="off"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="submit" className={ui.btnPrimary}>
                <Icon name="search" size={18} />
                <span className="sr-only">검색</span>
              </button>
            </form>
            <p className={styles.note}>한국 매장을 카카오 장소 검색으로 찾아요.</p>

            {q.length > 0 ? (
              <section aria-label="검색 결과" aria-busy={search.isFetching}>
                {search.isFetching && <p role="status">찾는 중…</p>}
                {search.isError && (
                  <p className={ui.alert} role="alert">
                    {search.error instanceof PlaceSearchError
                      ? search.error.message
                      : '매장을 찾지 못했어요. 잠시 뒤에 다시 시도해 주세요.'}
                  </p>
                )}
                {search.data && search.data.length === 0 && (
                  <p role="status">
                    ‘{q}’로 찾은 매장이 없어요. 다른 이름으로 찾거나 지도에서 직접 지정해 주세요.
                  </p>
                )}
                <ul className={styles.list}>
                  {search.data?.map((p) => (
                    <li key={p.placeId}>
                      <button
                        type="button"
                        className={styles.item}
                        onClick={() => onPick({ kind: 'place', place: p })}
                      >
                        <span className={styles.itemName}>{p.name}</span>
                        <span className={styles.itemSub}>
                          {p.roadAddress ?? p.address}
                          {!p.isCafe && p.category ? ` · ${p.category.split(' > ').at(-1)}` : ''}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              mine.data &&
              mine.data.length > 0 && (
                <section aria-labelledby={`${titleId}-mine`}>
                  <h3 id={`${titleId}-mine`} className={styles.sub}>
                    저장한 매장
                  </h3>
                  <ul className={styles.list}>
                    {mine.data.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          className={styles.item}
                          onClick={() => onPick({ kind: 'existing', cafe: c })}
                        >
                          <span className={styles.itemName}>{c.name}</span>
                          <span className={styles.itemSub}>
                            {[c.city, c.district].filter(Boolean).join(' ') || c.address}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            )}

            <button type="button" className={ui.btnSecondary} onClick={() => setView('pin')}>
              <Icon name="pin" size={18} />
              지도에서 직접 위치 지정
            </button>
          </>
        )}
      </div>
    </Dialog>
  )
}

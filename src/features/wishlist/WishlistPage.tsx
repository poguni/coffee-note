import { useQueryClient } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Chip } from '../../components/Chip/Chip'
import { ConfirmDialog } from '../../components/Dialog/ConfirmDialog'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { mapKeys, removeWishlist, updateWish, useMapPlaces, type WishPatch } from '../map/api'
import type { MapPlace } from '../map/places'
import { recordKeys } from '../record/api'
import { CafePicker } from '../record/CafePicker'
import { COUNTRIES, COUNTRY_LABELS, type Country } from '../settings/api'
import { applyPatches, moveWish, sortWishes } from './order'
import { regionOf, regionTabs } from './regions'
import { useAddWish } from './useAddWish'
import { useDragOrder } from './useDragOrder'
import { WishItem } from './WishItem'
import styles from './WishlistPage.module.css'

/**
 * 가 보고 싶은 카페 (M-06, 구현 계획 3-6): 매장 찾기로 담고, 나라·지역 탭으로 봅니다.
 * 별점·다녀온 표시·순서는 직접 정합니다 (2026-12-25 사용자 요청).
 * 그 매장에 방문 기록을 남기면 목록에서 저절로 빠집니다 (DB 트리거).
 */
export function WishlistPage() {
  const qc = useQueryClient()
  const places = useMapPlaces()
  const [picking, setPicking] = useState(false)
  const { message, setMessage, add } = useAddWish()
  const [removing, setRemoving] = useState<MapPlace | null>(null)
  const [params, setParams] = useSearchParams()
  const [announce, setAnnounce] = useState('')
  const wishes = sortWishes(places.data ?? [])
  const countOf = (c: Country) => wishes.filter((p) => p.cafe.country === c).length
  // 고른 탭은 주소에 남깁니다. 처음에는 담은 곳이 있는 나라
  const asked = COUNTRIES.find((c) => c === params.get('country'))
  const country = asked ?? (countOf('KR') === 0 && countOf('JP') > 0 ? 'JP' : 'KR')
  const tabs = regionTabs(wishes, country)
  const region = tabs.find((t) => t.label === params.get('region'))?.label ?? null
  const inTab = (p: MapPlace) =>
    p.cafe.country === country && (region === null || regionOf(p.cafe) === region)
  const shown = wishes.filter(inTab)
  const pick = (next: Country, label: string | null) =>
    setParams(label ? { country: next, region: label } : { country: next }, { replace: true })

  /**
   * 화면을 먼저 바꾸고, 저장은 한 번에 하나씩 차례로 합니다 (빠르게 여러 번 옮겨도 마지막 순서가 남게).
   * 실패하면 saved(마지막으로 저장된 값)로 되돌립니다. 인터넷이 끊겨 다시 불러오지 못해도 맞게 보입니다.
   */
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const pending = useRef(0)
  const failed = useRef(false)
  const saved = useRef<MapPlace[]>([])
  async function save(patches: Map<string, WishPatch>): Promise<boolean> {
    if (pending.current === 0) {
      setMessage(null)
      failed.current = false
      saved.current = qc.getQueryData<MapPlace[]>(mapKeys.places) ?? []
    }
    pending.current += 1
    const show = () =>
      qc.setQueryData<MapPlace[]>(mapKeys.places, (prev) => prev && applyPatches(prev, patches))
    show()
    // 불러오던 것을 멈추면 그 전 값으로 돌아가므로 한 번 더 입힙니다
    await qc.cancelQueries({ queryKey: mapKeys.places })
    show()
    const run = queue.current.then(async () => {
      // 하나가 실패해도 나머지가 끝날 때까지 기다려, 늦게 닿은 저장이 다음 저장을 덮지 않게 합니다
      const results = await Promise.allSettled(
        [...patches].map(([id, patch]) => updateWish(id, patch)),
      )
      const bad = results.find((r) => r.status === 'rejected')
      if (bad) throw bad.reason
      saved.current = applyPatches(saved.current, patches)
    })
    queue.current = run.catch(() => {})
    let ok = true
    try {
      await run
    } catch (e) {
      console.error(e)
      ok = false
      failed.current = true
      setMessage({ text: '저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.', error: true })
    }
    pending.current -= 1
    if (pending.current === 0) {
      if (failed.current) {
        const before = new Map(saved.current.map((p) => [p.cafe.id, p]))
        qc.setQueryData<MapPlace[]>(mapKeys.places, (prev) =>
          prev?.map((p) => {
            const { wishRating, wishVisited, wishOrder } = before.get(p.cafe.id) ?? p
            return { ...p, wishRating, wishVisited, wishOrder }
          }),
        )
      }
      void qc.invalidateQueries({ queryKey: mapKeys.places })
    }
    return ok
  }

  const refocus = useRef<string | null>(null)
  function move(id: string, by: number) {
    // 화면이 다시 그려지기 전에 또 옮겨도 맞게, 가장 새 목록에서 자리를 찾습니다
    const all = sortWishes(qc.getQueryData<MapPlace[]>(mapKeys.places) ?? [])
    const list = all.filter(inTab)
    const from = list.findIndex((p) => p.cafe.id === id)
    const to = from + by
    if (from < 0 || to < 0 || to >= list.length) return
    const ids = moveWish(
      all.map((p) => p.cafe.id),
      list.map((p) => p.cafe.id),
      from,
      to,
    )
    // 앞 저장이 실패해도 순서가 섞이지 않게 늘 전체 순서를 보냅니다
    const patches = ids.map((id, i): [string, WishPatch] => [id, { wish_order: i + 1 }])
    const { cafe } = list[from]
    refocus.current = cafe.id
    setAnnounce(`${cafe.name}, ${list.length}곳 가운데 ${to + 1}번째`)
    void save(new Map(patches))
  }
  const orderKey = shown.map((p) => p.cafe.id).join()
  const { listRef, start, offset, dragging } = useDragOrder(orderKey, (from, to) =>
    move(shown[from].cafe.id, to - from),
  )
  // 줄이 옮겨지면서 잃은 초점을 손잡이로 돌려줍니다 (방향키로 이어서 옮길 수 있게)
  useLayoutEffect(() => {
    if (refocus.current && document.activeElement === document.body)
      listRef.current
        ?.querySelector<HTMLElement>(`[data-wish-handle="${refocus.current}"]`)
        ?.focus()
    refocus.current = null
  }, [orderKey, listRef])

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>WISHLIST</p>
          <h1 className={styles.title}>가 보고 싶은 카페</h1>
        </div>
        <div className={styles.headerActions}>
          <Link className={ui.btnSecondary} to="/wishlist/recommend">
            카페 추천받기
          </Link>
          <Link className={ui.btnSecondary} to="/collections">
            지역 컬렉션
          </Link>
          <button type="button" className={ui.btnPrimary} onClick={() => setPicking(true)}>
            <Icon name="plus" size={18} strokeWidth={2.2} />
            매장 찾아 담기
          </button>
        </div>
      </header>

      <p
        role={message?.error ? 'alert' : 'status'}
        className={message?.error ? ui.alert : styles.message}
      >
        {message?.text}
      </p>

      {places.isPending ? (
        <p role="status">목록을 불러오는 중…</p>
      ) : places.isError && !places.data ? (
        <p className={ui.alert} role="alert">
          목록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
        </p>
      ) : wishes.length === 0 ? (
        <section className={`${ui.panel} ${styles.empty}`}>
          <h2 className={styles.emptyTitle}>아직 담아 둔 카페가 없어요</h2>
          <p>
            여행 전에 가 보고 싶은 카페를 담아 두면 지도에 점선 핀으로 보여요. 다녀와서 기록을
            남기면 목록에서 저절로 빠져요.
          </p>
        </section>
      ) : (
        <>
          <div className={styles.countries} role="group" aria-label="나라">
            {COUNTRIES.map((c) => (
              <button
                key={c}
                type="button"
                className={styles.countryTab}
                aria-pressed={c === country}
                onClick={() => pick(c, null)}
              >
                {COUNTRY_LABELS[c]}
                <span className={styles.count}>{countOf(c)}곳</span>
              </button>
            ))}
          </div>
          <div
            className={styles.regions}
            role="group"
            aria-label={`${COUNTRY_LABELS[country]} 지역`}
          >
            <Chip pressed={region === null} onToggle={() => pick(country, null)}>
              {COUNTRY_LABELS[country]} 전체 {countOf(country)}
            </Chip>
            {tabs.map((t) => (
              <Chip
                key={t.label}
                pressed={t.label === region}
                onToggle={() => pick(country, t.label)}
              >
                {t.label}
                {t.count > 0 && ` ${t.count}`}
              </Chip>
            ))}
          </div>
          <p id="wish-order-help" className={ui.hint}>
            왼쪽 손잡이를 끌면 순서가 바뀌어요. 키보드로는 손잡이에서 위아래 방향키를 누르세요.
          </p>
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>
          {shown.length === 0 ? (
            <p className={ui.notice}>
              {region ?? COUNTRY_LABELS[country]}에는 아직 담아 둔 카페가 없어요.
            </p>
          ) : (
            <ul
              ref={listRef}
              className={styles.list}
              aria-label={region ?? `${COUNTRY_LABELS[country]} 전체`}
              data-sorting={dragging !== null || undefined}
            >
              {shown.map((p, i) => (
                <WishItem
                  key={p.cafe.id}
                  place={p}
                  offset={offset(i)}
                  dragging={dragging === i}
                  onDragStart={(e) => start(e, i)}
                  onStep={(step) => move(p.cafe.id, step)}
                  onSave={(patch) => save(new Map([[p.cafe.id, patch]]))}
                  onRemove={() => setRemoving(p)}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {picking && (
        <CafePicker
          purpose="wishlist"
          onPick={(c) => {
            setPicking(false)
            void add(c)
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="가 보고 싶은 곳에서 뺄까요?"
          message={`‘${removing.cafe.name}’을(를) 목록과 지도에서 뺍니다. 지역 컬렉션에 담아 두었다면 거기서도 빠질 수 있어요.`}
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

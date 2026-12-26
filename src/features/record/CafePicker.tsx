import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { Dialog } from '../../components/Dialog/Dialog'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import {
  cafeAddress,
  type GooglePlaceResult,
  jaLang,
  nearbyCafes,
  parseJapaneseComponents,
  type PlaceResult,
  PlaceSearchError,
  searchPlaces,
} from '../../lib/places'
import { formatDistance, type LatLng } from '../map/nearby'
import { COUNTRIES, COUNTRY_LABELS, type Country, useSettings } from '../settings/api'
import { useHereCountry } from '../settings/hereCountry'
import { findSavedCafe, useMyCafes, useMyCafesNear } from './api'
import styles from './CafePicker.module.css'
import { countryAt, nearSuggestions } from './photoPlace'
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

/** 나라별 검색 서비스 이름과 안내 */
const SEARCH_INFO: Record<Country, { service: string; note: string; placeholder: string }> = {
  KR: {
    service: '카카오',
    note: '한국 매장을 카카오 장소 검색으로 찾아요.',
    placeholder: '매장 이름이나 동네 (예: 성수 카페)',
  },
  JP: {
    service: '구글',
    note: '일본 매장을 구글 지도에서 찾아요. 일본어·한국어·영어로 찾을 수 있어요.',
    placeholder: '매장 이름이나 동네 (예: 京都 喫茶)',
  },
}

/**
 * 매장 찾기 (PRD 7.3, 구현 계획 1-2·3-2): 나라 선택, 카카오(한국)·구글(일본) 장소 검색,
 * 저장해 둔 매장, 지도에서 직접 위치 지정.
 * 구글 결과는 이름을 확인·고치고 한국어 별칭을 적는 단계를 거칩니다 (구현 계획 M3-0).
 */
export function CafePicker({
  onPick,
  onClose,
  purpose = 'record',
  initial,
  photoAt = null,
}: {
  onPick: (choice: CafeChoice) => void
  onClose: () => void
  /** 'wishlist'면 가 보고 싶은 곳을 담는 용도: 저장한 매장 목록은 숨깁니다 (구현 계획 3-6) */
  purpose?: 'record' | 'wishlist'
  /** 처음부터 찾아 둘 검색어 (카페 추천). alias는 이름이 name과 맞는 일본 매장에만 채웁니다 */
  initial?: { country: Country; query: string; name: string; alias: string | null }
  /** 고른 사진을 찍은 자리: 근처 매장을 먼저 보여 줍니다 (PRD P-05) */
  photoAt?: LatLng | null
}) {
  const titleId = useId()
  const [view, setView] = useState<'search' | 'pin'>('search')
  const settings = useSettings()
  const photoCountry = photoAt && countryAt(photoAt)
  const [picked, setPicked] = useState<Country | null>(initial?.country ?? null)
  const { here } = useHereCountry()
  // 가 보고 싶은 곳은 한국에서 일본 매장을 찾는 일이 많아, 일본에 있을 때만 현재 위치를 따릅니다
  const hereNow = purpose === 'record' || here === 'JP' ? here : null
  /** 찾거나 적기 시작할 때의 현재 위치 나라: 그 뒤에 위치가 늦게 와도 나라가 바뀌지 않게 합니다 */
  const [hereAtStart, setHereAtStart] = useState<{ country: Country | null } | null>(null)
  const hereCountry = hereAtStart ? hereAtStart.country : hereNow
  const country = picked ?? photoCountry ?? hereCountry ?? settings.data?.defaultCountry ?? 'KR'
  const keepCountry = () => setHereAtStart((v) => v ?? { country: hereNow })
  const [confirming, setConfirming] = useState<GooglePlaceResult | null>(null)
  const [pickError, setPickError] = useState<string | null>(null)

  function pickPlace(p: PlaceResult) {
    if (p.provider === 'google') void pickGoogle(p)
    else onPick({ kind: 'place', place: p })
  }

  /** 구글 결과: 이미 저장한 매장이면 그대로 고르고, 처음이면 이름을 확인하는 단계로 */
  async function pickGoogle(p: GooglePlaceResult) {
    setPickError(null)
    try {
      const saved = await findSavedCafe('google', p.placeId)
      if (saved) onPick({ kind: 'existing', cafe: saved })
      else setConfirming(p)
    } catch {
      setPickError('매장을 고르지 못했어요. 잠시 뒤에 다시 눌러 주세요.')
    }
  }
  const [query, setQuery] = useState(initial?.query ?? '')
  const [submitted, setSubmitted] = useState('')
  const debounced = useDebounced(query.trim(), DEBOUNCE_MS)
  const q = submitted === query.trim() ? submitted : debounced
  const mine = useMyCafes(purpose === 'record')
  const mineNear = useMyCafesNear(photoCountry && photoAt)
  const nearby = useQuery({
    queryKey: ['places-nearby', photoCountry, photoAt?.lat, photoAt?.lng],
    queryFn: () => nearbyCafes(photoCountry!, photoAt!),
    enabled: photoCountry !== null,
    // 오프라인이면 기다리지 않고 바로 실패로 알립니다
    networkMode: 'always',
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
  // 저장한 매장까지 온 뒤에 보여 줍니다 (누르려는 순간 순서가 바뀌지 않게)
  const nearbyLoading = nearby.isLoading || mineNear.isLoading
  const suggestions =
    photoAt && !nearbyLoading
      ? nearSuggestions(photoAt, mineNear.data ?? [], nearby.data ?? [])
      : []
  const search = useQuery({
    queryKey: ['places', country, q],
    queryFn: () => searchPlaces(country, q),
    // 기본 국가를 불러온 뒤에 찾습니다 (다른 나라로 한 번 더 부르지 않게)
    enabled: q.length > 0 && !settings.isPending,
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
            {view === 'pin'
              ? '지도에서 위치 지정'
              : confirming
                ? '매장 확인'
                : purpose === 'wishlist'
                  ? '가 보고 싶은 카페 찾기'
                  : '매장 찾기'}
          </h2>
        </header>

        {view === 'pin' ? (
          <PinPicker
            // 기본 국가 설정이 늦게 와 나라가 바뀌면 그 나라 지도로 새로 엽니다
            key={country}
            country={country}
            onPick={onPick}
            onBack={() => setView('search')}
          />
        ) : confirming ? (
          <GoogleConfirm
            place={confirming}
            initialAlias={
              initial &&
              (confirming.name.includes(initial.name) || initial.name.includes(confirming.name))
                ? (initial.alias ?? '')
                : ''
            }
            confirmLabel={purpose === 'wishlist' ? '이 매장 담기' : '이 매장으로 정하기'}
            onPick={onPick}
            onBack={() => {
              setConfirming(null)
              // 검색 화면이 다시 그려진 뒤 검색창으로 초점을 돌려줍니다
              requestAnimationFrame(() => document.getElementById(`${titleId}-q`)?.focus())
            }}
          />
        ) : (
          <>
            <fieldset className={styles.countries}>
              <legend className="sr-only">찾을 나라</legend>
              {COUNTRIES.map((c) => (
                <label key={c} className={styles.segmentItem}>
                  <input
                    type="radio"
                    name={`${titleId}-country`}
                    value={c}
                    checked={country === c}
                    onChange={() => setPicked(c)}
                  />
                  <span>
                    {COUNTRY_LABELS[c]}
                    <small className={styles.service}> · {SEARCH_INFO[c].service}</small>
                  </span>
                </label>
              ))}
            </fieldset>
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
                placeholder={SEARCH_INFO[country].placeholder}
                autoComplete="off"
                enterKeyHint="search"
                value={query}
                onChange={(e) => {
                  keepCountry()
                  setQuery(e.target.value)
                }}
              />
              <button type="submit" className={ui.btnPrimary}>
                <Icon name="search" size={18} />
                <span className="sr-only">검색</span>
              </button>
            </form>
            <p className={styles.note}>{SEARCH_INFO[country].note}</p>

            {q.length > 0 ? (
              <section aria-label="검색 결과" aria-busy={search.isFetching}>
                {search.isFetching && <p role="status">찾는 중…</p>}
                {search.isError && (
                  <p className={ui.alert} role="alert">
                    {search.error instanceof PlaceSearchError
                      ? country === 'JP'
                        ? '매장을 찾지 못했어요. 인터넷 연결을 확인하고 잠시 뒤에 다시 찾아 주세요.'
                        : search.error.message
                      : '매장을 찾지 못했어요. 잠시 뒤에 다시 시도해 주세요.'}
                  </p>
                )}
                {search.data && search.data.length === 0 && (
                  <p role="status">
                    ‘{q}’에 맞는 매장이 없어요.{' '}
                    {country === 'KR'
                      ? '다른 이름으로 찾거나 지도에서 직접 지정해 주세요.'
                      : '일본어나 영어 이름으로도 찾아보세요.'}
                  </p>
                )}
                {pickError && (
                  <p className={ui.alert} role="alert">
                    {pickError}
                  </p>
                )}
                <ul className={styles.list}>
                  {search.data?.map((p) => (
                    <li key={p.placeId}>
                      <button
                        type="button"
                        className={styles.item}
                        lang={p.provider === 'google' ? 'ja' : undefined}
                        onClick={() => pickPlace(p)}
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
                {country === 'JP' && search.data && search.data.length > 0 && <GoogleAttribution />}
              </section>
            ) : (
              <>
                {photoCountry && (
                  <section aria-labelledby={`${titleId}-near`} aria-busy={nearbyLoading}>
                    <h3 id={`${titleId}-near`} className={styles.sub}>
                      사진을 찍은 곳 근처
                    </h3>
                    <p className={styles.nearNote}>
                      사진의 위치를 {SEARCH_INFO[photoCountry].service}에 보내 300m 안에서 찾아요.
                    </p>
                    {nearbyLoading && <p role="status">근처 매장을 찾는 중…</p>}
                    {nearby.isError && (
                      <p className={ui.alert} role="alert">
                        근처 매장을 찾지 못했어요. 이름으로 찾아 주세요.
                      </p>
                    )}
                    {!nearbyLoading && !nearby.isError && suggestions.length === 0 && (
                      <p role="status">300m 안에서 카페를 찾지 못했어요. 이름으로 찾아 주세요.</p>
                    )}
                    {pickError && (
                      <p className={ui.alert} role="alert">
                        {pickError}
                      </p>
                    )}
                    <ul className={styles.list}>
                      {suggestions.map((s) => {
                        const { name } = s.kind === 'saved' ? s.cafe : s.place
                        return (
                          <li key={s.kind === 'saved' ? s.cafe.id : s.place.placeId}>
                            <button
                              type="button"
                              className={styles.item}
                              onClick={() =>
                                s.kind === 'saved'
                                  ? onPick({ kind: 'existing', cafe: s.cafe })
                                  : pickPlace(s.place)
                              }
                            >
                              <span className={styles.itemName} lang={jaLang(name)}>
                                {name}
                              </span>
                              <span className={styles.itemSub}>
                                {formatDistance(s.km)} ·{' '}
                                {s.kind === 'saved' ? (
                                  '저장한 매장'
                                ) : (
                                  <span lang={jaLang(s.place.address)}>
                                    {s.place.roadAddress ?? s.place.address}
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                    {suggestions.some(
                      (s) => s.kind === 'place' && s.place.provider === 'google',
                    ) && <GoogleAttribution />}
                  </section>
                )}
                {purpose === 'record' && mine.data && mine.data.length > 0 && (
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
                            <span className={styles.itemName} lang={jaLang(c.name)}>
                              {c.name}
                            </span>
                            <span className={styles.itemSub}>
                              {[c.name_alias, cafeAddress(c) ?? COUNTRY_NAME[c.country]]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}

            <button
              type="button"
              className={ui.btnSecondary}
              onClick={() => {
                keepCountry()
                setView('pin')
              }}
            >
              <Icon name="pin" size={18} />
              지도에서 직접 위치 지정
            </button>
          </>
        )}
      </div>
    </Dialog>
  )
}

const COUNTRY_NAME: Record<string, string> = { KR: '한국', JP: '일본' }

/** 구글 장소 결과 옆의 출처 표시 (Places API 정책: 글자 "Google Maps", 번역하지 않음) */
function GoogleAttribution() {
  return (
    <p className={styles.attribution} translate="no">
      Google Maps
    </p>
  )
}

/**
 * 구글 결과 확인: 이름·동네는 사용자가 확인·고친 값을 내 기록으로 저장하고, 한국어 별칭을 적을 수 있습니다.
 * 주소는 저장하지 않습니다 (구현 계획 M3-0).
 */
function GoogleConfirm({
  place,
  initialAlias,
  confirmLabel,
  onPick,
  onBack,
}: {
  place: GooglePlaceResult
  initialAlias: string
  confirmLabel: string
  onPick: (choice: CafeChoice) => void
  onBack: () => void
}) {
  const id = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(place.name)
  const [alias, setAlias] = useState(initialAlias)
  const [district, setDistrict] = useState(
    () => parseJapaneseComponents(place.components).district ?? '',
  )
  const [error, setError] = useState<string | null>(null)

  // 누른 검색 결과가 사라지므로, 확인 화면의 첫 칸으로 초점을 옮깁니다
  useEffect(() => nameRef.current?.focus(), [])

  function confirm() {
    if (!name.trim()) {
      setError('매장 이름을 적어 주세요.')
      nameRef.current?.focus()
      return
    }
    onPick({
      kind: 'google',
      place,
      name: name.trim(),
      alias: alias.trim() || null,
      district: district.trim() || null,
    })
  }

  return (
    <div className={styles.confirm}>
      <div className={styles.found}>
        <p className={styles.itemName} lang="ja">
          {place.name}
        </p>
        <p className={styles.itemSub} lang="ja">
          {place.address}
        </p>
        <GoogleAttribution />
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-name`}>
          매장 이름
        </label>
        <input
          ref={nameRef}
          id={`${id}-name`}
          className={ui.input}
          value={name}
          maxLength={100}
          aria-invalid={Boolean(error && !name.trim()) || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-alias`}>
          한국어 별칭 (선택)
        </label>
        <input
          id={`${id}-alias`}
          className={ui.input}
          value={alias}
          maxLength={100}
          placeholder="예: 소와레"
          onChange={(e) => setAlias(e.target.value)}
        />
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-district`}>
          동네 (선택)
        </label>
        <input
          id={`${id}-district`}
          className={ui.input}
          value={district}
          maxLength={50}
          placeholder="예: 祇園, 中崎町"
          onChange={(e) => setDistrict(e.target.value)}
        />
      </div>
      <p className={styles.note}>
        구글 약관에 따라 주소는 저장하지 않고 볼 때마다 다시 불러와요. 이름과 동네는 내가 확인한
        대로 저장해요.
      </p>
      {error && (
        <p id={`${id}-error`} className={ui.alert} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" className={ui.btnSecondary} onClick={onBack}>
          검색으로
        </button>
        <button type="button" className={ui.btnPrimary} onClick={confirm}>
          {confirmLabel}
        </button>
      </div>
    </div>
  )
}

import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { Chip } from '../../components/Chip/Chip'
import { Icon } from '../../components/icons/Icon'
import { RecordCard } from '../../components/RecordCard/RecordCard'
import ui from '../../components/ui.module.css'
import { CAFE_TAGS } from '../../content/options'
import { longDate } from '../../lib/dates'
import { cafeAddress, jaLang, mapAppLink } from '../../lib/places'
import { CoffeeMap } from '../map/CoffeeMap'
import { placeArea, type MapPlace } from '../map/places'
import { PurchaseSection } from '../purchase/PurchaseSection'
import { recordKeys, useAllRecords, useCoverUrls, useGooglePlaceAddress } from '../record/api'
import type { DrinkRecord } from '../record/types'
import { COUNTRY_LABELS, type Country } from '../settings/api'
import { cafeStats, type CafeDetail, saveCafeName, saveCafeNotes, useCafeDetail } from './api'
import styles from './CafePage.module.css'

/**
 * 매장 상세 (/cafes/:id, PRD L-04, 구현 계획 4-3):
 * 방문 기록 모음, 평균 점수, 작은 지도, 지도 앱에서 열기, 매장 이름·메모·특징 태그 고치기, 산 원두.
 */
export function CafePage() {
  const { id } = useParams()
  const cafe = useCafeDetail(id)
  const records = useAllRecords()

  if (cafe.isPending) return <p role="status">매장을 불러오는 중…</p>
  // 이미 보여 주던 매장은 다시 불러오지 못해도 그대로 둡니다 (쓰던 메모가 사라지지 않게)
  if (cafe.isError && !cafe.data)
    return (
      <p className={ui.alert} role="alert">
        매장을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  if (!cafe.data)
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>매장을 찾지 못했어요</h1>
        <Link to="/" className={ui.btnSecondary}>
          홈으로
        </Link>
      </div>
    )
  const mine = (records.data ?? []).filter((r) => r.cafe.id === cafe.data!.id)
  return (
    <CafeView
      cafe={cafe.data}
      records={mine}
      loading={records.isPending}
      failed={records.isError}
    />
  )
}

function CafeView({
  cafe,
  records,
  loading,
  failed,
}: {
  cafe: CafeDetail
  records: DrinkRecord[]
  loading: boolean
  /** 기록을 불러오지 못함 (방문 0회로 잘못 보이지 않게 따로 알림) */
  failed: boolean
}) {
  const stats = cafeStats(records)
  const photos = useCoverUrls(records)
  const isGoogle = cafe.provider === 'google'
  const googleAddress = useGooglePlaceAddress(cafe)
  const address = isGoogle ? googleAddress.data : cafeAddress(cafe)
  const open = mapAppLink(cafe)
  // 가장 최근 방문의 마지막 잔 (지도 카드와 같은 기준). 기록은 최신 방문 먼저, 한 방문 안에서는 기록한 순서
  const latest = records.filter((r) => r.visitId === records[0]?.visitId).at(-1)
  const place: MapPlace | null =
    cafe.lat !== null && cafe.lng !== null
      ? {
          cafe: { ...cafe, lat: cafe.lat, lng: cafe.lng },
          wish: !loading && !failed && records.length === 0,
          visitCount: stats.visits,
          visits: [],
          lastVisitedAt: stats.lastVisitedAt,
          latest: latest ? { id: latest.id, name: latest.name, stars: latest.stars } : null,
          avgStars: stats.avgStars,
          coverThumb: null,
          no: 1,
          wishRating: null,
          wishVisited: false,
          wishOrder: null,
        }
      : null
  const country = (cafe.country === 'JP' ? 'JP' : 'KR') as Country

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.kicker}>
          {[COUNTRY_LABELS[country], placeArea(cafe)].filter(Boolean).join(' · ')}
        </p>
        <h1 className={styles.title} lang={jaLang(cafe.name)}>
          {cafe.name}
        </h1>
        {cafe.name_alias && <p className={styles.alias}>{cafe.name_alias}</p>}
        {address && (
          <p className={styles.address}>
            <span lang={isGoogle ? 'ja' : undefined}>{address}</span>
            {isGoogle && (
              <span className={styles.attribution} translate="no">
                Google Maps
              </span>
            )}
          </p>
        )}
        <CafeNameEditor key={cafe.id} cafe={cafe} />
      </header>

      {failed ? (
        <p className={ui.alert} role="alert">
          방문 기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
        </p>
      ) : (
        <dl className={styles.stats}>
          <div>
            <dt>방문</dt>
            <dd>{stats.visits}회</dd>
          </div>
          <div>
            <dt>기록한 잔</dt>
            <dd>{stats.drinks}잔</dd>
          </div>
          <div>
            <dt>평균 점수</dt>
            <dd>{stats.avgStars === null ? '–' : stats.avgStars.toFixed(1)}</dd>
          </div>
          <div>
            <dt>최근 방문</dt>
            <dd>{stats.lastVisitedAt ? longDate(stats.lastVisitedAt) : '–'}</dd>
          </div>
        </dl>
      )}

      <section className={styles.mapBox} aria-label="매장 위치">
        {place ? (
          <div className={styles.map}>
            <CoffeeMap
              tab={cafe.country === 'KR' && !isGoogle ? 'kr' : 'jp'}
              places={[place]}
              selectedId={null}
              onSelect={() => {}}
              embedded
            />
          </div>
        ) : (
          <p className={ui.notice}>지도에 표시할 위치가 없는 매장이에요.</p>
        )}
        <div className={styles.actions}>
          <a className={ui.btnSecondary} href={open.href} target="_blank" rel="noreferrer">
            <Icon name="pin" size={18} />
            {open.label}
          </a>
          <Link className={ui.btnPrimary} to={`/new?cafe=${cafe.id}`}>
            <Icon name="plus" size={18} strokeWidth={2.2} />
            여기서 한 잔 기록
          </Link>
        </div>
      </section>

      <CafeNotes key={cafe.id} cafe={cafe} />

      <PurchaseSection key={`purchase-${cafe.id}`} cafe={cafe} />

      <section aria-labelledby="cafe-records" className={styles.records}>
        <h2 id="cafe-records" className={styles.sectionTitle}>
          방문 기록
        </h2>
        {loading ? (
          <p role="status">기록을 불러오는 중…</p>
        ) : failed ? null : records.length === 0 ? (
          <p>아직 이 매장의 방문 기록이 없어요.</p>
        ) : (
          <ul className={styles.cards}>
            {records.map((r) => (
              <li key={r.id}>
                <RecordCard
                  record={r}
                  photoUrl={r.cover ? photos[r.cover.thumb_path] : undefined}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** 매장 이름·별칭·동네 고치기. 매장 정보라 이 매장의 모든 기록·지도·검색에 함께 바뀝니다 */
function CafeNameEditor({ cafe }: { cafe: CafeDetail }) {
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const openButton = useRef<HTMLButtonElement>(null)

  const opened = useRef(false)

  // 양식이 사라져 초점을 잃었으면 버튼으로 돌려줍니다 (그 사이 다른 칸을 쓰고 있으면 그대로 둠)
  useEffect(() => {
    if (!editing && opened.current && document.activeElement === document.body)
      openButton.current?.focus()
    opened.current = editing
  }, [editing])

  return (
    <>
      {editing && (
        <CafeNameForm
          cafe={cafe}
          onClose={(didSave) => {
            setEditing(false)
            setSaved(didSave)
          }}
        />
      )}
      <div className={styles.saveRow}>
        {!editing && (
          <button
            ref={openButton}
            type="button"
            className={ui.btnSecondary}
            onClick={() => {
              setSaved(false)
              setEditing(true)
            }}
          >
            매장 이름 고치기
          </button>
        )}
        <p role="status" className={styles.saveMsg}>
          {saved && '매장 이름을 고쳤어요.'}
        </p>
      </div>
    </>
  )
}

function CafeNameForm({ cafe, onClose }: { cafe: CafeDetail; onClose: (saved: boolean) => void }) {
  const id = useId()
  const qc = useQueryClient()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(cafe.name)
  const [alias, setAlias] = useState(cafe.name_alias ?? '')
  const [district, setDistrict] = useState(cafe.district ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<'name' | 'save' | null>(null)
  const isJp = cafe.country === 'JP'

  useEffect(() => nameRef.current?.focus(), [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!name.trim()) {
      setError('name')
      nameRef.current?.focus()
      return
    }
    setSaving(true)
    setError(null)
    try {
      await saveCafeName(cafe.id, { name, alias, district })
    } catch (err) {
      console.error(err)
      setError('save')
      setSaving(false)
      return
    }
    // 다시 불러오지 못해도 새 이름이 보이게 화면 값을 먼저 바꿉니다
    qc.setQueryData<CafeDetail>(
      [...recordKeys.all, 'cafe', cafe.id],
      (prev) =>
        prev && {
          ...prev,
          name: name.trim(),
          name_alias: alias.trim() || null,
          district: district.trim() || null,
        },
    )
    // 닫혀 있던 한 잔은 옛 이름을 버려, 뒤로 가서 기록 고치기를 열어도 새 이름이 보이게 합니다
    qc.removeQueries({ queryKey: ['records', 'drink'], type: 'inactive' })
    await qc.invalidateQueries({ queryKey: recordKeys.all })
    void qc.invalidateQueries({ queryKey: recordKeys.cafes })
    onClose(true)
  }

  return (
    <form
      className={`${ui.panel} ${styles.notes}`}
      aria-label="매장 이름 고치기"
      aria-busy={saving}
      noValidate
      onSubmit={(e) => void submit(e)}
    >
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
          aria-invalid={error === 'name' || undefined}
          aria-describedby={error === 'name' ? `${id}-error` : undefined}
          onChange={(e) => {
            setError(null)
            setName(e.target.value)
          }}
        />
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-alias`}>
          {isJp ? '한국어 별칭 (선택)' : '별칭 (선택)'}
        </label>
        <input
          id={`${id}-alias`}
          className={ui.input}
          value={alias}
          maxLength={100}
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
          placeholder={isJp ? '예: 祇園, 中崎町' : '예: 성수'}
          onChange={(e) => setDistrict(e.target.value)}
        />
      </div>
      <p className={ui.hint}>
        이 매장의 모든 기록과 지도에 함께 바뀌어요. 지도에는 별칭이 있으면 별칭이 먼저 보여요.
      </p>
      {error && (
        <p id={`${id}-error`} className={ui.alert} role="alert">
          {error === 'name'
            ? '매장 이름을 적어 주세요.'
            : '저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.'}
        </p>
      )}
      <div className={styles.saveRow}>
        <button type="submit" className={ui.btnPrimary} disabled={saving}>
          {saving ? '저장하는 중…' : '이름 저장'}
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

/** 매장 메모와 특징 태그 (매장 정보라 이 매장의 모든 방문에 함께 보임) */
function CafeNotes({ cafe }: { cafe: CafeDetail }) {
  const id = useId()
  const qc = useQueryClient()
  const [memo, setMemo] = useState(cafe.memo ?? '')
  const [tags, setTags] = useState(cafe.tags)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const choices = [...CAFE_TAGS, ...cafe.tags.filter((t) => !CAFE_TAGS.includes(t))]
  const changed =
    memo.trim() !== (cafe.memo ?? '') ||
    tags.length !== cafe.tags.length ||
    tags.some((t) => !cafe.tags.includes(t))

  async function save() {
    setState('saving')
    try {
      await saveCafeNotes(cafe.id, memo, tags)
      await qc.invalidateQueries({ queryKey: recordKeys.all })
      void qc.invalidateQueries({ queryKey: recordKeys.cafes })
      setState('saved')
    } catch (e) {
      console.error(e)
      setState('error')
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className={`${ui.panel} ${styles.notes}`}>
      <h2 id={`${id}-title`} className={styles.sectionTitle}>
        매장 메모와 특징
      </h2>
      <fieldset className={styles.tagSet}>
        <legend className={ui.label}>매장 특징</legend>
        <div className={styles.chips}>
          {choices.map((t) => (
            <Chip
              key={t}
              pressed={tags.includes(t)}
              onToggle={() => {
                setState('idle')
                setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))
              }}
            >
              {t}
            </Chip>
          ))}
        </div>
      </fieldset>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-memo`}>
          매장 메모
        </label>
        <textarea
          id={`${id}-memo`}
          className={`${ui.input} ${styles.memo}`}
          value={memo}
          maxLength={1000}
          rows={3}
          placeholder="예: 2층 창가 자리가 조용해요"
          onChange={(e) => {
            setState('idle')
            setMemo(e.target.value)
          }}
        />
      </div>
      <div className={styles.saveRow}>
        <button
          type="button"
          className={ui.btnPrimary}
          disabled={!changed || state === 'saving'}
          onClick={() => void save()}
        >
          {state === 'saving' ? '저장하는 중…' : '메모와 특징 저장'}
        </button>
        <p role={state === 'error' ? 'alert' : 'status'} className={styles.saveMsg}>
          {state === 'saved' && '저장했어요.'}
          {state === 'error' && '저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.'}
        </p>
      </div>
    </section>
  )
}

import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import { RecordCard } from '../../components/RecordCard/RecordCard'
import ui from '../../components/ui.module.css'
import { DRINK_TYPE_LABEL, type DrinkType } from '../../content/drinks'
import { useAllRecords, useCoverUrls } from '../record/api'
import { COUNTRY_LABELS, COUNTRIES } from '../settings/api'
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filterOptions,
  filterRecords,
  filtersToParams,
  groupByMonth,
  parseFilters,
  type RecordFilters,
} from './filter'
import styles from './RecordsPage.module.css'

const SCORE_STEPS = [3, 3.5, 4, 4.5, 5]

/**
 * 전체 기록 (/records, 구현 계획 4-1·4-2): 최신순 타임라인(달마다 묶음), 검색, 필터.
 * 검색어와 필터는 주소에 남아 새로 고쳐도 같은 결과가 보입니다.
 */
export function RecordsPage() {
  const id = useId()
  const [params, setParams] = useSearchParams()
  const fromUrl = parseFilters(params)
  // 검색창은 화면 상태로 들고(한글·일본어 조합 입력이 끊기지 않게) 주소에는 뒤따라 남깁니다
  const [q, setQ] = useState(fromUrl.q)
  const filters = { ...fromUrl, q }
  const count = activeFilterCount(filters)
  const [open, setOpen] = useState(count > 0)
  const records = useAllRecords()

  function update(patch: Partial<RecordFilters>) {
    setParams(filtersToParams({ ...filters, ...patch }), { replace: true })
  }

  const all = records.data ?? []
  const found = filterRecords(all, filters)
  const options = filterOptions(all)
  // 대표 사진 주소는 검색·필터와 관계없이 전체 기록에 한 번 받아 둡니다
  const photos = useCoverUrls(all)
  const searching = count > 0 || filters.q.trim() !== ''

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>ALL RECORDS</p>
          <h1 className={styles.title}>전체 기록</h1>
        </div>
        <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
          <Icon name="search" size={18} />
          <label className="sr-only" htmlFor={`${id}-q`}>
            기록 검색 (매장, 음료, 원두, 메모)
          </label>
          <input
            id={`${id}-q`}
            type="search"
            className={styles.searchInput}
            placeholder="매장, 음료, 원두, 메모로 찾기"
            autoComplete="off"
            enterKeyHint="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              update({ q: e.target.value })
            }}
          />
        </form>
      </header>

      <div className={styles.filterBar}>
        <button
          type="button"
          className={styles.filterToggle}
          aria-expanded={open}
          aria-controls={`${id}-filters`}
          onClick={() => setOpen((v) => !v)}
        >
          필터{count > 0 && ` (${count})`}
        </button>
        {searching && (
          <button
            type="button"
            className={styles.clear}
            onClick={() => {
              setQ('')
              setParams(filtersToParams(EMPTY_FILTERS), { replace: true })
            }}
          >
            모두 지우기
          </button>
        )}
      </div>

      <div id={`${id}-filters`} className={styles.filters} hidden={!open}>
        <Select
          label="국가"
          value={filters.country ?? ''}
          options={COUNTRIES.map((c) => [c, COUNTRY_LABELS[c]])}
          onChange={(v) => update({ country: (v || null) as RecordFilters['country'] })}
        />
        <Select
          label="음료 유형"
          value={filters.type ?? ''}
          options={Object.entries(DRINK_TYPE_LABEL)}
          onChange={(v) => update({ type: (v || null) as DrinkType | null })}
        />
        <Select
          label="가공 방식"
          value={filters.process ?? ''}
          options={options.processes.map((p) => [p.id, p.label])}
          onChange={(v) => update({ process: v || null })}
        />
        <Select
          label="산지"
          value={filters.origin ?? ''}
          options={options.origins.map((o) => [o, o])}
          onChange={(v) => update({ origin: v || null })}
        />
        <Select
          label="향미"
          value={filters.flavor ?? ''}
          // 향미 구름에서 고른 세부 향미(꽃 · 자스민)는 목록에 없으므로 더해 보여 줍니다
          options={[
            ...new Set([...options.flavors, ...(filters.flavor ? [filters.flavor] : [])]),
          ].map((f) => [f, f])}
          onChange={(v) => update({ flavor: v || null })}
        />
        <Select
          label="점수"
          value={filters.min ? String(filters.min) : ''}
          options={SCORE_STEPS.map((s) => [String(s), s === 5 ? '5점만' : `${s}점 이상`])}
          onChange={(v) => update({ min: v ? Number(v) : null })}
        />
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-from`}>
            방문일부터
          </label>
          <input
            id={`${id}-from`}
            type="date"
            className={ui.input}
            value={filters.from ?? ''}
            max={filters.to ?? undefined}
            onChange={(e) => update({ from: e.target.value || null })}
          />
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-to`}>
            방문일까지
          </label>
          <input
            id={`${id}-to`}
            type="date"
            className={ui.input}
            value={filters.to ?? ''}
            min={filters.from ?? undefined}
            onChange={(e) => update({ to: e.target.value || null })}
          />
        </div>
      </div>

      {records.isPending ? (
        <p role="status">기록을 불러오는 중…</p>
      ) : records.isError ? (
        <p className={ui.alert} role="alert">
          기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
        </p>
      ) : (
        <>
          <p className={styles.count} role="status">
            {searching ? `${all.length}잔 중 ${found.length}잔을 찾았어요` : `모두 ${all.length}잔`}
          </p>
          {all.length === 0 ? (
            <p className={styles.empty}>
              아직 기록이 없어요. <Link to="/new">첫 한 잔을 기록</Link>해 보세요.
            </p>
          ) : found.length === 0 ? (
            <p className={styles.empty}>조건에 맞는 기록이 없어요. 검색어나 필터를 바꿔 보세요.</p>
          ) : (
            groupByMonth(found).map((g) => (
              <section key={g.key} aria-labelledby={`${id}-${g.key}`} className={styles.month}>
                <h2 id={`${id}-${g.key}`} className={styles.monthTitle}>
                  {g.label}
                  <span className={styles.monthCount}>{g.records.length}잔</span>
                </h2>
                <ul className={styles.cards}>
                  {g.records.map((r) => (
                    <li key={r.id}>
                      <RecordCard
                        record={r}
                        photoUrl={r.cover ? photos[r.cover.thumb_path] : undefined}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </div>
  )
}

/** 필터 하나: "전체"와 고를 수 있는 값. 고를 값이 없으면 그리지 않습니다 */
function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: [string, string][]
  onChange: (value: string) => void
}) {
  const id = useId()
  if (options.length === 0 && !value) return null
  return (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={id}>
        {label}
      </label>
      <select id={id} className={ui.input} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">전체</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
        {value && !options.some(([v]) => v === value) && <option value={value}>{value}</option>}
      </select>
    </div>
  )
}

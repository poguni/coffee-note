import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import { ScoreInput } from '../../components/ScoreBadge/ScoreInput'
import ui from '../../components/ui.module.css'
import { QUICK_TYPES, quickTypeOf } from '../../content/drinks'
import { todayISO } from '../../lib/dates'
import { cafeAddress } from '../../lib/places'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { DraftNotice } from '../draft/DraftNotice'
import { useAutosave } from '../draft/useAutosave'
import { useSignedUrls } from './api'
import { CafePicker } from './CafePicker'
import { NoteExamples } from './NoteExamples'
import { photoSpot } from './photoPlace'
import { PhotoSlots } from './PhotoSlots'
import { toSavedQuick, type QuickValues, type RestoredQuick } from './quickDraft'
import styles from './RecordForm.module.css'
import type { PhotoSaved } from './api'
import type { Cafe, CafeChoice, DrinkRecord, PhotoDraft, RecordInput } from './types'
import { usePhotoPreviews } from './usePhotoPreviews'

/** 머리글 오른쪽 문구와 저장 버튼 이름 (시안 A·B·C 빠른 기록) */
const TAGLINE: Record<Theme, string> = {
  roastery: '30초면 충분해요',
  lab: 'QUICK LOG · 30s',
  kissaten: 'スタンプ',
}
const SAVE_LABEL: Record<Theme, string> = {
  roastery: '라벨 붙이기 (저장)',
  lab: '샘플 저장',
  kissaten: '스탬프 찍기 (저장)',
}

export type SubmitMode = 'save' | 'detail'

type Errors = Partial<Record<'cafe' | 'name' | 'stars' | 'submit', string>>

function choiceLabel(choice: CafeChoice): { name: string; sub: string } {
  if (choice.kind === 'existing') {
    const c = choice.cafe
    return {
      name: c.name,
      sub: [c.name_alias, cafeAddress(c), '저장한 매장'].filter(Boolean).join(' · '),
    }
  }
  if (choice.kind === 'google')
    return {
      name: choice.name,
      sub: [choice.alias, choice.place.address, 'Google Maps'].filter(Boolean).join(' · '),
    }
  if (choice.kind === 'place')
    return {
      name: choice.place.name,
      sub: `${choice.place.roadAddress ?? choice.place.address} · 카카오 장소 검색`,
    }
  if (choice.country === 'JP')
    return {
      name: choice.name,
      sub: [choice.alias, choice.district, '일본 · 직접 지정'].filter(Boolean).join(' · '),
    }
  const address = cafeAddress({
    road_address: choice.roadAddress,
    building_name: choice.buildingName,
    address: choice.address,
  })
  return { name: choice.name, sub: `${address ?? '지도에서 지정한 위치'} · 직접 지정` }
}

/** 고치기: 저장된 한 잔에서 처음 값 */
function initialFrom(record: DrinkRecord | undefined): QuickValues | null {
  if (!record) return null
  return {
    cafe: { kind: 'existing', cafe: record.cafe },
    visitedAt: record.visitedAt,
    name: record.name,
    quickTypeId: quickTypeOf(record.drinkType, record.brewMethod)?.id ?? null,
    temperature: record.temperature,
    stars: record.stars,
    note: record.note ?? '',
    photos: record.photos.map<PhotoDraft>((p) => ({ key: p.id, kind: p.kind, existing: p })),
  }
}

/**
 * 빠른 기록 양식 (PRD R-01, 화면 구성 8장, 시안 빠른 기록):
 * 매장 · 음료 이름 · 유형 칩 · HOT/ICE · 사진 3장 · 종합 점수 · 한 줄 감상.
 * 필수는 매장, 음료 이름, 종합 점수뿐입니다 (제품 원칙 "가볍게 기록").
 */
export function RecordForm({
  record,
  initialCafe,
  draftKey = null,
  restored,
  onRestart,
  onSubmit,
  onClose,
  onSavingChange,
  titleId,
}: {
  /** 있으면 고치기 */
  record?: DrinkRecord
  /** 새 기록을 이 매장으로 시작 (가 보고 싶은 카페·지도에서 "기록 남기기") */
  initialCafe?: Cafe
  /** 새 기록: 쓰는 동안 기기에 임시 저장할 자리 (R-06) */
  draftKey?: string | null
  /** 임시 저장에서 되살린 값 */
  restored?: RestoredQuick
  /** 임시 저장을 버리고 빈 양식으로 다시 열기 */
  onRestart?: () => void
  /**
   * 저장. 사진 한 장을 올릴 때마다 onPhotoSaved로 알려 주면 그 사진을 '이미 올린 사진'으로 바꿉니다.
   * 서버에 저장되면 바로 onSaved를 불러 임시 저장을 지웁니다 (목록을 새로 받는 동안 앱을 닫아도 두 번 저장하지 않게).
   * mode가 'detail'이면 저장한 뒤 자세한 기록으로 이어 갑니다 (새 기록에서만).
   */
  onSubmit: (
    input: RecordInput,
    onPhotoSaved: PhotoSaved,
    mode: SubmitMode,
    onSaved: () => void,
  ) => Promise<void>
  onClose: () => void
  /** 저장 중에는 대화상자를 닫지 못하게 바깥에 알립니다 */
  onSavingChange?: (saving: boolean) => void
  titleId: string
}) {
  const { theme } = useTheme()
  const id = useId()
  const init = initialFrom(record) ?? restored?.values
  const [cafe, setCafe] = useState<CafeChoice | null>(
    init ? init.cafe : initialCafe ? { kind: 'existing', cafe: initialCafe } : null,
  )
  const [picking, setPicking] = useState(false)
  const [visitedAt, setVisitedAt] = useState(init?.visitedAt ?? todayISO())
  const [name, setName] = useState(init?.name ?? '')
  const [quickTypeId, setQuickTypeId] = useState<string | null>(init?.quickTypeId ?? null)
  const [temperature, setTemperature] = useState<'hot' | 'ice' | null>(init?.temperature ?? null)
  const [stars, setStars] = useState(init?.stars ?? 0)
  const [note, setNote] = useState(init?.note ?? '')
  const [photos, setPhotos] = useState<PhotoDraft[]>(init?.photos ?? [])
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const cafeButton = useRef<HTMLButtonElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const modeRef = useRef<SubmitMode>('save')
  const urls = useSignedUrls(record?.photos.map((p) => p.thumb_path) ?? [])

  usePhotoPreviews(photos, setPhotos)

  // 임시 저장 (R-06): 무엇이든 적었을 때만 남깁니다
  const [today] = useState(todayISO)
  const draftValue = useMemo(
    () => toSavedQuick({ cafe, visitedAt, name, quickTypeId, temperature, stars, note, photos }),
    [cafe, visitedAt, name, quickTypeId, temperature, stars, note, photos],
  )
  // 고치기는 임시 저장이 없어, 매장 상세로 떠나기 전에 고친 내용이 있는지 봅니다
  const [firstValue] = useState(draftValue)
  const edited = draftValue !== firstValue
  const cafeChosen =
    cafe !== null && !(cafe.kind === 'existing' && cafe.cafe.id === initialCafe?.id)
  const dirty =
    cafeChosen ||
    visitedAt !== today ||
    Boolean(name.trim() || quickTypeId || temperature || stars || note.trim() || photos.length)
  const discardDraft = useAutosave(draftKey, draftValue, dirty)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    // "자세히 쓰기" 버튼으로 보냈으면 저장 뒤 자세한 기록으로. Enter(암시적 제출)는 늘 그냥 저장입니다
    const mode = modeRef.current
    modeRef.current = 'save'
    const next: Errors = {}
    if (!cafe) next.cafe = '매장을 골라 주세요.'
    if (!name.trim()) next.name = '무엇을 마셨는지 적어 주세요.'
    if (stars <= 0) next.stars = '점수를 골라 주세요.'
    setErrors(next)
    if (next.cafe) return cafeButton.current?.focus()
    if (next.name) return document.getElementById(`${id}-name`)?.focus()
    if (next.stars)
      return document
        .querySelector<HTMLButtonElement>(`[aria-labelledby="${id}-score-q"] button`)
        ?.focus()

    // 유형 칩을 고르지 않았으면, 고치기는 원래 값(자세한 기록에서 고른 방식 포함)을 지키고 새 기록은 블랙커피
    const chip = QUICK_TYPES.find((t) => t.id === quickTypeId)
    const drinkType = chip?.drink_type ?? record?.drinkType ?? 'black'
    const brewMethod = chip ? chip.brew_method : (record?.brewMethod ?? null)

    // 성공한 사진은 '이미 올린 사진'으로 바꿔, 실패 뒤 다시 저장할 때 중복으로 올리지 않게 합니다
    const markSaved: PhotoSaved = (key, photo) =>
      setPhotos((prev) =>
        prev.map((p) =>
          p.key === key ? { key, kind: p.kind, existing: photo, previewUrl: p.previewUrl } : p,
        ),
      )

    setSaving(true)
    onSavingChange?.(true)
    try {
      await onSubmit(
        {
          cafe: cafe!,
          visitedAt,
          name,
          drinkType,
          brewMethod,
          temperature,
          stars,
          note,
          photos,
        },
        markSaved,
        mode,
        discardDraft,
      )
    } catch (err) {
      console.error(err)
      setErrors({
        submit:
          '저장하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요. 쓴 내용은 그대로 있어요.',
      })
      setSaving(false)
      onSavingChange?.(false)
    }
  }

  // 사진 위치로 매장 추천 (P-05)
  const photoAt = photoSpot(photos)
  const label = cafe ? choiceLabel(cafe) : null

  return (
    <>
      <form ref={formRef} className={styles.form} onSubmit={submit} noValidate aria-busy={saving}>
        <header className={styles.header}>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="닫기"
            onClick={onClose}
            disabled={saving}
          >
            <Icon name="close" strokeWidth={2} />
          </button>
          <h1 id={titleId} className={styles.title}>
            {record ? '기록 고치기' : '빠른 기록'}
          </h1>
          <span
            className={styles.tagline}
            lang={theme === 'kissaten' ? 'ja' : undefined}
            aria-hidden="true"
          >
            {TAGLINE[theme]}
          </span>
        </header>

        <div className={styles.body}>
          {restored && onRestart && (
            <DraftNotice
              message={
                restored.cafeLost
                  ? '쓰던 기록을 이어서 보여 드려요. 골라 둔 매장은 찾을 수 없어 다시 골라 주세요.'
                  : '쓰던 기록을 이어서 보여 드려요.'
              }
              discardLabel="버리고 새로 쓰기"
              disabled={saving}
              onDiscard={() => {
                discardDraft()
                onRestart()
              }}
            />
          )}
          <section className={styles.card} aria-label="매장">
            <span className={styles.pin}>
              <Icon name="pin" size={26} strokeWidth={2} />
            </span>
            <div className={styles.cafeText}>
              {label ? (
                <>
                  <span className={styles.cafeName}>{label.name}</span>
                  <span className={styles.cafeSub}>{label.sub}</span>
                </>
              ) : (
                <span className={styles.cafeSub}>
                  어느 매장에서 마셨나요?
                  {photoAt && ' 사진을 찍은 곳 근처 매장을 보여 드릴게요.'}
                </span>
              )}
            </div>
            <button
              ref={cafeButton}
              type="button"
              className={styles.pill}
              aria-describedby={errors.cafe ? `${id}-cafe-err` : undefined}
              onClick={() => setPicking(true)}
            >
              {cafe ? '바꾸기' : '매장 찾기'}
            </button>
          </section>
          {record && (
            <p className={ui.hint}>
              ‘바꾸기’는 다른 매장으로 옮길 때 써요. 매장 이름은{' '}
              <Link
                to={`/cafes/${record.cafe.id}`}
                onClick={(e) => {
                  if (
                    saving ||
                    (edited &&
                      !window.confirm('고친 내용을 아직 저장하지 않았어요. 버리고 이동할까요?'))
                  )
                    e.preventDefault()
                }}
              >
                매장 상세에서 고치기
              </Link>
            </p>
          )}
          {errors.cafe && (
            <p id={`${id}-cafe-err`} className={ui.alert} role="alert">
              {errors.cafe}
            </p>
          )}

          <section className={styles.group} aria-label="음료">
            <label htmlFor={`${id}-name`} className={styles.q}>
              무엇을 마셨나요?
            </label>
            <input
              id={`${id}-name`}
              className={ui.input}
              value={name}
              maxLength={100}
              placeholder="예: 에티오피아 구지 함벨라"
              aria-invalid={Boolean(errors.name) || undefined}
              aria-describedby={errors.name ? `${id}-name-err` : undefined}
              onChange={(e) => setName(e.target.value)}
            />
            {errors.name && (
              <p id={`${id}-name-err`} className={ui.alert} role="alert">
                {errors.name}
              </p>
            )}
            <div className={styles.chips} role="group" aria-label="음료 유형">
              {QUICK_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={styles.chip}
                  aria-pressed={quickTypeId === t.id}
                  onClick={() => setQuickTypeId(quickTypeId === t.id ? null : t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className={styles.temps} role="group" aria-label="온도">
              {(['hot', 'ice'] as const).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  className={styles.temp}
                  data-temp={tp}
                  aria-pressed={temperature === tp}
                  onClick={() => setTemperature(temperature === tp ? null : tp)}
                >
                  {tp.toUpperCase()}
                </button>
              ))}
            </div>
          </section>

          <section className={styles.group} aria-labelledby={`${id}-photo-q`}>
            <h2 id={`${id}-photo-q`} className={styles.q}>
              사진 <span className={styles.qSub}>최대 3장 · 첫 사진이 대표</span>
            </h2>
            <PhotoSlots photos={photos} setPhotos={setPhotos} urls={urls.data ?? {}} />
          </section>

          <section className={styles.card} aria-labelledby={`${id}-score-q`}>
            <div className={styles.scoreBox}>
              <h2 id={`${id}-score-q`} className={styles.q}>
                얼마나 좋았나요?
              </h2>
              <ScoreInput
                value={stars}
                onChange={setStars}
                labelledBy={`${id}-score-q`}
                invalid={Boolean(errors.stars)}
                describedBy={errors.stars ? `${id}-score-err` : undefined}
              />
            </div>
          </section>
          {errors.stars && (
            <p id={`${id}-score-err`} className={ui.alert} role="alert">
              {errors.stars}
            </p>
          )}

          <section className={styles.group}>
            <label htmlFor={`${id}-note`} className={styles.q}>
              한 줄 감상
            </label>
            <textarea
              id={`${id}-note`}
              className={`${ui.input} ${styles.note}`}
              rows={2}
              maxLength={200}
              placeholder="예: 식을수록 레몬 사탕 같은 단맛!"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <NoteExamples inputId={`${id}-note`} value={note} onChange={setNote} />
          </section>

          <div className={styles.dateRow}>
            <label htmlFor={`${id}-date`} className={styles.q}>
              방문일
            </label>
            <input
              id={`${id}-date`}
              className={`${ui.input} ${styles.date}`}
              type="date"
              value={visitedAt}
              max={todayISO()}
              required
              onChange={(e) => e.target.value && setVisitedAt(e.target.value)}
            />
          </div>
          {record && record.visitDrinkCount > 1 && (
            <p className={ui.notice}>
              이 방문에는 {record.visitDrinkCount}잔이 함께 기록되어 있어요. 매장이나 방문일을
              바꾸면 {record.visitDrinkCount}잔 모두에 적용돼요.
            </p>
          )}

          {errors.submit && (
            <p className={ui.alert} role="alert">
              {errors.submit}
            </p>
          )}
        </div>

        <footer className={styles.footer}>
          {!record && (
            <button
              type="button"
              className={ui.btnSecondary}
              disabled={saving}
              onClick={() => {
                modeRef.current = 'detail'
                formRef.current?.requestSubmit()
              }}
            >
              자세히 쓰기
            </button>
          )}
          <button type="submit" className={`${ui.btnPrimary} ${styles.save}`} disabled={saving}>
            {saving ? '저장하는 중…' : record ? '고친 내용 저장' : SAVE_LABEL[theme]}
          </button>
        </footer>
      </form>

      {/* 매장 찾기 창은 검색 form을 가지므로 기록 form 바깥에 둡니다 (form 안의 form 금지) */}
      {picking && (
        <CafePicker
          photoAt={photoAt}
          onClose={() => setPicking(false)}
          onPick={(choice) => {
            setCafe(choice)
            setErrors((e) => ({ ...e, cafe: undefined }))
            setPicking(false)
          }}
        />
      )}
    </>
  )
}

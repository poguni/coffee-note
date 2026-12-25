import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { Chip } from '../../components/Chip/Chip'
import { HelpSheet } from '../../components/HelpSheet/HelpSheet'
import { ScoreInput } from '../../components/ScoreBadge/ScoreInput'
import ui from '../../components/ui.module.css'
import { CAFE_RATINGS, CAFE_TAGS, YES_MAYBE_NO } from '../../content/options'
import { longDate } from '../../lib/dates'
import { readDraft } from '../../lib/drafts'
import { useAuth } from '../auth/AuthContext'
import { groupBeans } from '../bean/beans'
import { DraftNotice } from '../draft/DraftNotice'
import { useAutosave } from '../draft/useAutosave'
import { downloadPhoto, recordKeys, useAllRecords, useSignedUrls } from '../record/api'
import { PhotoSlots } from '../record/PhotoSlots'
import type { PhotoDraft } from '../record/types'
import { photosForDraft, usePhotoPreviews } from '../record/usePhotoPreviews'
import { useSettings } from '../settings/api'
import {
  baselineFrom,
  draftSignature,
  newDrinkDraft,
  notesHidden,
  patchDrink,
  restoreVisitDraft,
  saveVisitDetail,
  useVisit,
  visitDraftFrom,
  type DrinkDraft,
  type SavedVisitDraft,
  type VisitDetail,
  type VisitDraft,
} from './api'
import { DrinkEditor, type DrinkErrors, type HelpTarget } from './DrinkEditor'
import styles from './VisitEditPage.module.css'

/** 자세한 기록 (/visits/:id/edit, PRD R-02·R-03, 구현 계획 2-4~2-7) */
export function VisitEditPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { data: visit, isPending, isError } = useVisit(id)
  const [restarted, setRestarted] = useState(false)
  // 쓰다 만 내용이 있으면 이어서 보여 줍니다 (PRD R-06). 기기에서만 읽어 인터넷과 상관없습니다
  const draftKey = `${user!.id}:visit:${id}`
  const saved = useQuery({
    queryKey: ['draft', draftKey],
    queryFn: () => readDraft<SavedVisitDraft>(draftKey),
    networkMode: 'always',
    staleTime: Infinity,
    gcTime: 0,
  })

  if (isPending || saved.isPending) return <p role="status">기록을 불러오는 중…</p>
  if (isError)
    return (
      <p className={ui.alert} role="alert">
        기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  if (!visit)
    return (
      <section className={ui.panel}>
        <h1>기록을 찾지 못했어요</h1>
        <Link to="/" className={ui.btnSecondary}>
          홈으로
        </Link>
      </section>
    )
  // 불러온 방문을 기준으로 고정해, 뒤에서 다시 불러와도 입력 중인 값이 바뀌지 않게 합니다
  return (
    <VisitEditor
      key={`${visit.id}:${restarted}`}
      visit={visit}
      draftKey={draftKey}
      saved={restarted ? null : (saved.data ?? null)}
      onRestart={() => setRestarted(true)}
    />
  )
}

function VisitEditor({
  visit: loaded,
  draftKey,
  saved,
  onRestart,
}: {
  visit: VisitDetail
  draftKey: string
  /** 이 기기에 남은 임시 저장 */
  saved: SavedVisitDraft | null
  /** 임시 저장을 버리고 저장된 기록으로 다시 열기 */
  onRestart: () => void
}) {
  const [original] = useState(loaded)
  const id = useId()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const qc = useQueryClient()
  const { user } = useAuth()
  const { data: settings } = useSettings()
  const beginner = settings?.beginnerMode ?? true
  const [draft, setDraft] = useState<VisitDraft>(() =>
    saved ? restoreVisitDraft(saved, original) : visitDraftFrom(original),
  )
  // 서버에 지금 저장된 잔·사진 (저장 단계마다 saveVisitDetail이 고침)
  const [baseline] = useState(() => baselineFrom(original))
  const [errors, setErrors] = useState<Record<string, DrinkErrors>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [help, setHelp] = useState<HelpTarget | null>(null)
  const urls = useSignedUrls(original.photos.map((p) => p.thumb_path))

  const records = useAllRecords()
  const beans = useMemo(() => groupBeans(records.data ?? []), [records.data])

  // 임시 저장 (R-06): 저장된 기록과 달라졌을 때만 남깁니다
  const [base] = useState(() => draftSignature(visitDraftFrom(original)))
  const draftValue = useMemo<SavedVisitDraft>(
    () => ({
      draft: { ...draft, photos: photosForDraft(draft.photos) },
      known: { drinks: [...baseline.drinkIds], photos: baseline.photos.map((p) => p.id) },
      // 이어 쓰는 동안에는 처음 쓰기 시작한 때를 지켜, 다시 열어도 "그 사이 바뀌었다"고 알립니다
      base: saved?.base ?? base,
    }),
    [draft, baseline, saved, base],
  )
  const dirty = useMemo(() => draftSignature(draft) !== base, [draft, base])
  const discardDraft = useAutosave(draftKey, draftValue, dirty)

  // 돌아갈 곳: 이 화면을 연 한 잔 (없으면 첫 잔)
  const from = params.get('drink')
  const backTo = `/drinks/${from && baseline.drinkIds.includes(from) ? from : baseline.drinkIds[0]}`

  // 저장하는 동안에는 화면을 떠나지 않습니다. 떠난 뒤 저장이 실패하면 어디까지 저장됐는지 몰라
  // 이어 쓸 때 잔·사진이 두 번 생길 수 있습니다
  const savingRef = useRef(false)
  const blocker = useBlocker(() => savingRef.current)
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset()
  }, [blocker])

  const updateDrink = (key: string, patch: Partial<DrinkDraft>) =>
    setDraft((prev) => ({ ...prev, drinks: patchDrink(prev.drinks, key, patch) }))
  const setPhotos = (next: PhotoDraft[] | ((prev: PhotoDraft[]) => PhotoDraft[])) =>
    setDraft((prev) => ({
      ...prev,
      photos: typeof next === 'function' ? next(prev.photos) : next,
    }))
  usePhotoPreviews(draft.photos, setPhotos)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, DrinkErrors> = {}
    for (const d of draft.drinks) {
      const err: DrinkErrors = {}
      if (!d.name.trim()) err.name = '무엇을 마셨는지 적어 주세요.'
      if (d.stars <= 0) err.stars = '점수를 골라 주세요.'
      if (err.name || err.stars) next[d.key] = err
    }
    setErrors(next)
    const firstBad = draft.drinks.find((d) => next[d.key])
    if (firstBad) {
      // 처음 빠진 칸으로 초점을 옮깁니다 (이름 → 종합 점수)
      const nameInput = document.querySelector<HTMLInputElement>(
        `[data-drink-name="${firstBad.key}"]`,
      )
      if (next[firstBad.key].name) nameInput?.focus()
      else
        nameInput
          ?.closest('section')
          ?.querySelector<HTMLButtonElement>('button[aria-label*="점 주기"]')
          ?.focus()
      return
    }

    setSaving(true)
    savingRef.current = true
    setSubmitError(null)
    try {
      const ids = await saveVisitDetail(original, baseline, draft, user!.id, {
        // 저장에 성공한 잔·원두·사진은 '저장된 것'으로 바꿔, 실패 뒤 다시 저장해도 중복으로 만들지 않습니다
        onDrinkSaved: (key, drinkId) => updateDrink(key, { id: drinkId }),
        onBeanSaved: (key, oldId, beanId, bean) =>
          setDraft((prev) => ({
            ...prev,
            drinks: prev.drinks.map((d) =>
              d.key === key || (oldId && d.beanId === oldId) ? { ...d, beanId, beanBase: bean } : d,
            ),
          })),
        onPhotoSaved: (key, photo) =>
          setPhotos((prev) =>
            prev.map((p) =>
              p.key === key
                ? {
                    key,
                    kind: p.kind,
                    existing: photo,
                    previewUrl: p.previewUrl,
                    drinkKey: p.drinkKey,
                  }
                : p,
            ),
          ),
      })
      discardDraft()
      await qc.invalidateQueries({ queryKey: recordKeys.all })
      void qc.invalidateQueries({ queryKey: recordKeys.cafes })
      // 연 잔으로 돌아갑니다. 그 잔을 뺐으면 남은 첫 잔으로
      const kept = [...ids.values()]
      const target = from && kept.includes(from) ? from : ids.get(draft.drinks[0].key)
      savingRef.current = false
      navigate(`/drinks/${target}`, { replace: true })
    } catch (err) {
      console.error(err)
      setSubmitError(
        '저장하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요. 쓴 내용은 그대로 있어요.',
      )
      // 일부만 저장됐을 수 있으니 다른 화면이 실제 상태를 보여 주도록 새로 불러옵니다
      void qc.invalidateQueries({ queryKey: recordKeys.all })
      savingRef.current = false
      setSaving(false)
    }
  }

  // 라벨 읽기(P-06)에 쓸 원두 카드 사진: 방금 고른 사진이거나 이미 올린 사진
  const beanPhoto = draft.photos.find((p) => p.kind === 'bean')
  const loadBeanPhoto =
    beanPhoto &&
    (async () => beanPhoto.prepared?.full ?? downloadPhoto(beanPhoto.existing!.storage_path))

  const drinkOptions = draft.drinks.map((d, i) => ({
    key: d.key,
    label: `${i + 1}잔째${d.name.trim() ? ` · ${d.name.trim()}` : ''}`,
  }))

  return (
    <>
      <form
        className={styles.page}
        onSubmit={submit}
        noValidate
        aria-busy={saving}
        onKeyDown={(e) => {
          // 긴 양식이라 글자 칸에서 Enter(모바일 "이동")를 눌러도 저장되지 않게 합니다 (저장은 버튼으로만)
          const t = e.target as HTMLElement
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && t instanceof HTMLInputElement)
            e.preventDefault()
        }}
      >
        <Link to={backTo} className={styles.back}>
          ← 돌아가기
        </Link>
        <header className={styles.head}>
          <h1 className={styles.title}>자세한 기록</h1>
          <p className={styles.sub}>
            {original.cafe.name} · {longDate(original.visitedAt)}
          </p>
          <p className={ui.hint}>
            모두 선택 입력이에요. 아는 것만 채우고, 나중에 언제든 더 보완할 수 있어요.
          </p>
        </header>

        {saved && (
          <DraftNotice
            message={
              saved.base === base
                ? '쓰던 내용을 이어서 보여 드려요. 아직 저장하지 않았어요.'
                : '쓰던 내용을 이어서 보여 드려요. 그 사이 이 기록이 바뀌었으니, 저장하기 전에 한 번 확인해 주세요.'
            }
            discardLabel="쓰던 내용 버리기"
            disabled={saving}
            onDiscard={() => {
              discardDraft()
              onRestart()
            }}
          />
        )}

        {draft.drinks.map((d, i) => (
          <DrinkEditor
            key={d.key}
            index={i}
            drink={d}
            country={original.cafe.country}
            beginner={beginner}
            beans={beans}
            beansFailed={records.isError}
            hideNotes={notesHidden(d, draft.drinks)}
            loadBeanPhoto={loadBeanPhoto}
            errors={errors[d.key] ?? {}}
            helpKey={help?.key ?? null}
            onHelp={setHelp}
            onChange={(patch) => updateDrink(d.key, patch)}
            onRemove={
              draft.drinks.length > 1
                ? () =>
                    setDraft((prev) => ({
                      ...prev,
                      drinks: prev.drinks.filter((x) => x.key !== d.key),
                    }))
                : undefined
            }
          />
        ))}
        <button
          type="button"
          className={`${ui.btnSecondary} ${styles.addDrink}`}
          onClick={() =>
            setDraft((prev) => ({ ...prev, drinks: [...prev.drinks, newDrinkDraft()] }))
          }
        >
          + 같은 방문에 한 잔 더하기
        </button>

        <section className={styles.block} aria-labelledby={`${id}-photo`}>
          <h2 id={`${id}-photo`} className={styles.blockTitle}>
            사진 <span className={styles.evalSub}>최대 3장 · 첫 사진이 대표</span>
          </h2>
          <PhotoSlots
            photos={draft.photos}
            setPhotos={setPhotos}
            urls={urls.data ?? {}}
            drinks={drinkOptions}
          />
        </section>

        <section className={styles.block} aria-labelledby={`${id}-cafe`}>
          <h2 id={`${id}-cafe`} className={styles.blockTitle}>
            매장 평가 <span className={styles.evalSub}>{original.cafe.name}</span>
          </h2>
          {CAFE_RATINGS.map((r) => (
            <div key={r.id} className={styles.ratingRow}>
              <h3 id={`${id}-${r.id}`} className={ui.label}>
                {r.label}
              </h3>
              <ScoreInput
                value={draft.ratings[r.id]}
                labelledBy={`${id}-${r.id}`}
                onChange={(v) =>
                  setDraft((prev) => ({ ...prev, ratings: { ...prev.ratings, [r.id]: v } }))
                }
              />
              {draft.ratings[r.id] > 0 && (
                <button
                  type="button"
                  className={styles.clear}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, ratings: { ...prev.ratings, [r.id]: 0 } }))
                  }
                >
                  {r.label} 점수 지우기
                </button>
              )}
            </div>
          ))}

          <fieldset className={styles.fieldset}>
            <legend className={ui.label}>다시 올래요?</legend>
            <div className={styles.chips}>
              {YES_MAYBE_NO.map((c) => (
                <Chip
                  key={c.id}
                  pressed={draft.revisit === c.id}
                  onToggle={() =>
                    setDraft((prev) => ({
                      ...prev,
                      revisit: prev.revisit === c.id ? null : (c.id as VisitDraft['revisit']),
                    }))
                  }
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend className={ui.label}>매장 특징</legend>
            <p className={styles.chipHint}>매장 정보라서 이 매장의 다른 방문에도 함께 보여요.</p>
            <div className={styles.chips}>
              {CAFE_TAGS.map((t) => (
                <Chip
                  key={t}
                  pressed={draft.cafeTags.includes(t)}
                  onToggle={() =>
                    setDraft((prev) => ({
                      ...prev,
                      cafeTags: prev.cafeTags.includes(t)
                        ? prev.cafeTags.filter((x) => x !== t)
                        : [...prev.cafeTags, t],
                    }))
                  }
                >
                  {t}
                </Chip>
              ))}
            </div>
          </fieldset>

          <div className={ui.field}>
            <label className={ui.label} htmlFor={`${id}-memo`}>
              방문 메모
            </label>
            <textarea
              id={`${id}-memo`}
              className={ui.input}
              rows={3}
              maxLength={1000}
              value={draft.memo}
              onChange={(e) => setDraft((prev) => ({ ...prev, memo: e.target.value }))}
            />
          </div>
        </section>

        {submitError && (
          <p className={ui.alert} role="alert">
            {submitError}
          </p>
        )}
        <footer className={styles.footer}>
          <button
            type="button"
            className={ui.btnSecondary}
            disabled={saving}
            // 취소는 쓰던 내용을 버립니다 (위의 "돌아가기"로 나가면 임시 저장이 남음)
            onClick={() => {
              discardDraft()
              navigate(backTo)
            }}
          >
            취소
          </button>
          <button type="submit" className={`${ui.btnPrimary} ${styles.save}`} disabled={saving}>
            {saving ? '저장하는 중…' : '자세한 기록 저장'}
          </button>
        </footer>
      </form>

      {help && (
        <HelpSheet
          key={help.key}
          content={help.content}
          current={help.current}
          onClose={() => setHelp(null)}
        />
      )}
    </>
  )
}

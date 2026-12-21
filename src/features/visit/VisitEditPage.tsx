import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Chip } from '../../components/Chip/Chip'
import { HelpSheet } from '../../components/HelpSheet/HelpSheet'
import { ScoreInput } from '../../components/ScoreBadge/ScoreInput'
import ui from '../../components/ui.module.css'
import { CAFE_RATINGS, CAFE_TAGS, YES_MAYBE_NO } from '../../content/options'
import { longDate } from '../../lib/dates'
import { useAuth } from '../auth/AuthContext'
import { recordKeys, useSignedUrls } from '../record/api'
import { PhotoSlots } from '../record/PhotoSlots'
import type { PhotoDraft } from '../record/types'
import { useSettings } from '../settings/api'
import {
  baselineFrom,
  newDrinkDraft,
  saveVisitDetail,
  useVisit,
  visitDraftFrom,
  type DrinkDraft,
  type VisitDetail,
  type VisitDraft,
} from './api'
import { DrinkEditor, type DrinkErrors, type HelpTarget } from './DrinkEditor'
import styles from './VisitEditPage.module.css'

/** 자세한 기록 (/visits/:id/edit, PRD R-02·R-03, 구현 계획 2-4~2-7) */
export function VisitEditPage() {
  const { id } = useParams()
  const { data: visit, isPending, isError } = useVisit(id)

  if (isPending) return <p role="status">기록을 불러오는 중…</p>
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
  return <VisitEditor key={visit.id} visit={visit} />
}

function VisitEditor({ visit: loaded }: { visit: VisitDetail }) {
  const [original] = useState(loaded)
  const id = useId()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const qc = useQueryClient()
  const { user } = useAuth()
  const { data: settings } = useSettings()
  const beginner = settings?.beginnerMode ?? true
  const [draft, setDraft] = useState<VisitDraft>(() => visitDraftFrom(original))
  // 서버에 지금 저장된 잔·사진 (저장 단계마다 saveVisitDetail이 고침)
  const [baseline] = useState(() => baselineFrom(original))
  const [errors, setErrors] = useState<Record<string, DrinkErrors>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [help, setHelp] = useState<HelpTarget | null>(null)
  const urls = useSignedUrls(original.photos.map((p) => p.thumb_path))

  // 화면을 떠날 때 새 사진 미리보기 주소를 돌려줍니다
  const photosRef = useRef(draft.photos)
  useEffect(() => {
    photosRef.current = draft.photos
  }, [draft.photos])
  useEffect(
    () => () => photosRef.current.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl)),
    [],
  )

  // 돌아갈 곳: 이 화면을 연 한 잔 (없으면 첫 잔)
  const from = params.get('drink')
  const backTo = `/drinks/${from && baseline.drinks.some((d) => d.id === from) ? from : baseline.drinks[0]?.id}`

  const updateDrink = (key: string, patch: Partial<DrinkDraft>) =>
    setDraft((prev) => ({
      ...prev,
      drinks: prev.drinks.map((d) => (d.key === key ? { ...d, ...patch } : d)),
    }))
  const setPhotos = (next: PhotoDraft[] | ((prev: PhotoDraft[]) => PhotoDraft[])) =>
    setDraft((prev) => ({
      ...prev,
      photos: typeof next === 'function' ? next(prev.photos) : next,
    }))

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
    setSubmitError(null)
    try {
      const ids = await saveVisitDetail(original, baseline, draft, user!.id, {
        // 저장에 성공한 잔·원두·사진은 '저장된 것'으로 바꿔, 실패 뒤 다시 저장해도 중복으로 만들지 않습니다
        onDrinkSaved: (key, drinkId) => updateDrink(key, { id: drinkId }),
        onBeanSaved: (key, beanId) => updateDrink(key, { beanId }),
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
      await qc.invalidateQueries({ queryKey: recordKeys.all })
      void qc.invalidateQueries({ queryKey: recordKeys.cafes })
      // 연 잔으로 돌아갑니다. 그 잔을 뺐으면 남은 첫 잔으로
      const kept = [...ids.values()]
      const target = from && kept.includes(from) ? from : ids.get(draft.drinks[0].key)
      navigate(`/drinks/${target}`, { replace: true })
    } catch (err) {
      console.error(err)
      setSubmitError(
        '저장하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요. 쓴 내용은 그대로 있어요.',
      )
      // 일부만 저장됐을 수 있으니 다른 화면이 실제 상태를 보여 주도록 새로 불러옵니다
      void qc.invalidateQueries({ queryKey: recordKeys.all })
      setSaving(false)
    }
  }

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

        {draft.drinks.map((d, i) => (
          <DrinkEditor
            key={d.key}
            index={i}
            drink={d}
            country={original.cafe.country}
            beginner={beginner}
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
          <Link to={backTo} className={ui.btnSecondary} aria-disabled={saving || undefined}>
            취소
          </Link>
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

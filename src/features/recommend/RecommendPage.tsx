import { useQueryClient } from '@tanstack/react-query'
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Chip } from '../../components/Chip/Chip'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { CAFE_TASTES, type CafeTasteId } from '../../content/cafeTastes'
import { readDraft, writeDraft } from '../../lib/drafts'
import { jaLang, type PlaceResult } from '../../lib/places'
import { useAuth } from '../auth/AuthContext'
import { mapKeys, saveWishlist, type WishSaveResult } from '../map/api'
import { recordKeys } from '../record/api'
import { CafePicker } from '../record/CafePicker'
import type { CafeChoice } from '../record/types'
import { COUNTRIES, COUNTRY_LABELS, type Country, useSettings } from '../settings/api'
import { useAddWish } from '../wishlist/useAddWish'
import { buildPrompt, type CafeIdea, IdeaParseError, type IdeaResult, parseIdeas } from './ideas'
import { findIdea, ideaChoice } from './match'
import { AI_TIERS, AiError, askAi, readAiKey, readAiModels, readAiTier } from './openrouter'
import styles from './RecommendPage.module.css'

interface IdeaNote {
  text: string
  error?: boolean
  /** 지도에서 찾아 담은 매장. 구글이면 출처를 함께 보여 줍니다 */
  place?: PlaceResult
}

const ADDED_LABEL: Record<WishSaveResult, string> = {
  saved: '담았어요',
  already: '이미 담은 곳',
  visited: '다녀온 곳',
}

/**
 * 카페 추천받기 (구현 계획 9-1~9-3): 나라·도시·취향으로 AI에게 묻고, 추천받은 곳을 지도에서 찾아 담습니다.
 * AI가 없는 매장을 말할 수 있으므로 답을 그대로 저장하지 않고 카카오·구글 검색에서 고른 매장만 저장합니다.
 */
export function RecommendPage() {
  const { user } = useAuth()
  const settings = useSettings()
  const [pickedCountry, setPickedCountry] = useState<Country | null>(null)
  const country = pickedCountry ?? settings.data?.defaultCountry ?? 'KR'
  const [city, setCity] = useState('')
  const [tastes, setTastes] = useState<CafeTasteId[]>([])
  const [aiKey] = useState(() => (user ? readAiKey(user.id) : null))
  const [tier] = useState(readAiTier)
  const [aiModel] = useState(() => readAiModels()[tier])
  const [manual, setManual] = useState(false)
  const [answer, setAnswer] = useState('')
  /** 복사 결과. 조건이 바뀌어 프롬프트가 달라지면 보여 주지 않습니다 */
  const [copied, setCopied] = useState<{ prompt: string; text: string } | null>(null)
  const prompt = buildPrompt({ country, city, tastes })
  const [error, setError] = useState<{ at: 'form' | 'answer'; text: string } | null>(null)
  const [asking, setAsking] = useState<AbortController | null>(null)
  const [cost, setCost] = useState<number | null>(null)
  const [result, setResult] = useState<IdeaResult | null>(null)
  const [finding, setFinding] = useState<CafeIdea | null>(null)
  const [added, setAdded] = useState<Record<string, WishSaveResult>>({})
  const { message, setMessage, add } = useAddWish()
  /** 방금 담으려고 고른 추천 (결과 문장을 그 항목 안에 보여 줌) */
  const [picked, setPicked] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const qc = useQueryClient()
  /** 한꺼번에 담지 않을 추천 (처음에는 모두 체크) */
  const [unchecked, setUnchecked] = useState<string[]>([])
  /** 한꺼번에 담은 뒤 항목마다 보여 줄 문장 */
  const [notes, setNotes] = useState<Record<string, IdeaNote>>({})
  const [bulkText, setBulkText] = useState('')
  /** 추천이 바뀌거나 화면을 떠나면 올려서, 하던 일괄 담기를 멈춥니다 */
  const bulkRun = useRef(0)
  const bulkRef = useRef<HTMLParagraphElement>(null)
  // 모두 담아 버튼이 사라지면 초점을 결과 문장으로 옮깁니다
  useEffect(() => {
    if (bulkText && !saving && document.activeElement === document.body) bulkRef.current?.focus()
  }, [bulkText, saving])
  useEffect(
    () => () => {
      bulkRun.current += 1
    },
    [],
  )
  const findRefs = useRef(new Map<string, HTMLButtonElement>())
  const focusAdded = useRef(false)
  const askRef = useRef<HTMLButtonElement>(null)
  const cityRef = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLHeadingElement>(null)
  const focusResult = useRef(false)
  // 결과가 화면에 그려진 뒤에 초점을 옮깁니다
  useEffect(() => {
    if (!focusResult.current) return
    focusResult.current = false
    resultRef.current?.focus()
  }, [result])
  const draftKey = user ? `recommend:${user.id}` : null

  // 마지막 추천을 다시 보여 줍니다 (비용을 들여 받은 답이 화면을 옮기면 사라지지 않게)
  useEffect(() => {
    if (!draftKey) return
    let live = true
    void readDraft<IdeaResult>(draftKey).then((saved) => {
      if (live && saved) setResult((now) => now ?? saved)
    })
    return () => {
      live = false
    }
  }, [draftKey])

  // 화면을 떠나면 묻던 것을 멈춥니다
  useEffect(() => () => asking?.abort(), [asking])

  function cityReady(): boolean {
    setError(null)
    if (city.trim()) return true
    setError({ at: 'form', text: '도시를 적어 주세요.' })
    cityRef.current?.focus()
    return false
  }

  function show(text: string, spent: number | null) {
    const next = parseIdeas(text, { country, city })
    setResult(next)
    setCost(spent)
    setAdded({})
    bulkRun.current += 1
    setUnchecked([])
    setNotes({})
    setBulkText('')
    setMessage(null)
    setPicked(null)
    if (draftKey) void writeDraft(draftKey, next)
    focusResult.current = true
  }

  async function ask() {
    if (!aiKey || asking || !cityReady()) return
    const controller = new AbortController()
    setAsking(controller)
    try {
      const { text, cost: spent } = await askAi(prompt, {
        key: aiKey,
        model: aiModel.model,
        signal: controller.signal,
      })
      if (!controller.signal.aborted) show(text, spent)
    } catch (e) {
      if (controller.signal.aborted) return
      if (!(e instanceof AiError || e instanceof IdeaParseError)) console.error(e)
      setError({
        at: 'form',
        text:
          e instanceof AiError || e instanceof IdeaParseError
            ? e.message
            : '추천받지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
      })
    } finally {
      setAsking(null)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (aiKey) void ask()
    else if (cityReady()) setManual(true)
  }

  async function copyPrompt() {
    setCopied(null)
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied({ prompt, text: '프롬프트를 복사했어요.' })
    } catch {
      setCopied({ prompt, text: '복사하지 못했어요. 위 글을 직접 골라 복사해 주세요.' })
    }
  }

  async function save(idea: CafeIdea, choice: CafeChoice) {
    setFinding(null)
    setPicked(idea.name)
    setNotes((now) => {
      const rest = { ...now }
      delete rest[idea.name]
      return rest
    })
    setSaving(true)
    const saved = await add(choice)
    setSaving(false)
    if (!saved) return
    // 초점이 있던 버튼이 '담았어요'로 바뀌므로 초점도 옮깁니다
    const focused = document.activeElement === findRefs.current.get(idea.name)
    setAdded((now) => ({ ...now, [idea.name]: saved }))
    if (focused) focusAdded.current = true
  }

  const left = result?.ideas.filter((idea) => !added[idea.name]) ?? []
  const chosen = left.filter((idea) => !unchecked.includes(idea.name))

  /** 체크한 추천을 하나씩 지도에서 찾아 담습니다. 같은 매장인지 확실하지 않으면 담지 않고 남겨 둡니다 */
  async function saveChosen() {
    if (saving || !result || chosen.length === 0) return
    const run = ++bulkRun.current
    const live = () => bulkRun.current === run
    const count = { saved: 0, already: 0, visited: 0, missed: 0, failed: 0 }
    setSaving(true)
    setPicked(null)
    setNotes({})
    for (const [i, idea] of chosen.entries()) {
      setBulkText(`지도에서 찾아 담는 중… ${i + 1}/${chosen.length}`)
      try {
        const place = await findIdea(idea, result)
        if (!live()) break
        if (place) {
          const saved = await saveWishlist(ideaChoice(idea, result, place))
          if (!live()) break
          count[saved] += 1
          setAdded((now) => ({ ...now, [idea.name]: saved }))
          setNotes((now) => ({
            ...now,
            [idea.name]: {
              text: '지도에서 찾은 매장: ',
              place,
            },
          }))
        } else {
          count.missed += 1
          setUnchecked((now) => [...now, idea.name])
          setNotes((now) => ({
            ...now,
            [idea.name]: {
              text: '같은 매장을 확실히 찾지 못했어요. ‘지도에서 찾아 담기’로 직접 골라 주세요.',
            },
          }))
        }
      } catch (e) {
        console.error(e)
        if (!live()) break
        count.failed += 1
        setNotes((now) => ({
          ...now,
          [idea.name]: { text: '담지 못했어요. 잠시 뒤에 다시 시도해 주세요.', error: true },
        }))
      }
    }
    setSaving(false)
    void qc.invalidateQueries({ queryKey: mapKeys.places })
    void qc.invalidateQueries({ queryKey: recordKeys.cafes })
    if (!live()) return
    setBulkText(
      [
        `${count.saved}곳을 담았어요.`,
        count.already && `${count.already}곳은 이미 담은 곳이에요.`,
        count.visited && `${count.visited}곳은 이미 다녀온 곳이에요.`,
        count.missed && `${count.missed}곳은 지도에서 확실히 찾지 못해 남겨 두었어요.`,
        count.failed && `${count.failed}곳은 담지 못했어요. 다시 눌러 주세요.`,
      ]
        .filter(Boolean)
        .join(' '),
    )
  }

  function readAnswer(text: string) {
    setError(null)
    try {
      show(text, null)
    } catch (e) {
      if (!(e instanceof IdeaParseError)) throw e
      setError({ at: 'answer', text: e.message })
    }
  }

  async function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 파일을 다시 골라도 읽도록
    if (!file) return
    const text = await file.text()
    setAnswer(text)
    readAnswer(text)
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to="/wishlist">← 가 보고 싶은 카페</Link>
        <h1 className={styles.title}>카페 추천받기</h1>
      </header>

      <form className={`${ui.panel} ${styles.form}`} onSubmit={submit} noValidate>
        <fieldset className={styles.group}>
          <legend className={ui.label}>나라</legend>
          <div className={styles.options}>
            {COUNTRIES.map((c) => (
              <label key={c} className={styles.radio}>
                <input
                  type="radio"
                  name="recommend-country"
                  value={c}
                  checked={country === c}
                  onChange={() => setPickedCountry(c)}
                />
                {COUNTRY_LABELS[c]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className={ui.field}>
          <label className={ui.label} htmlFor="recommend-city">
            도시
          </label>
          <input
            ref={cityRef}
            id="recommend-city"
            className={ui.input}
            value={city}
            maxLength={50}
            autoComplete="off"
            placeholder={country === 'JP' ? '예: 교토, 도쿄 시부야' : '예: 전주, 서울 성수동'}
            aria-invalid={(error?.at === 'form' && !city.trim()) || undefined}
            aria-describedby={error?.at === 'form' ? 'recommend-error' : undefined}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
        <fieldset className={styles.group} aria-describedby="recommend-taste-hint">
          <legend className={ui.label}>취향 (선택)</legend>
          <p id="recommend-taste-hint" className={ui.hint}>
            여러 개를 고를 수 있어요. 고르지 않으면 대중적으로 인기 있는 카페를 추천해요.
          </p>
          <div className={styles.options}>
            {CAFE_TASTES.map((t) => (
              <Chip
                key={t.id}
                pressed={tastes.includes(t.id)}
                onToggle={() =>
                  setTastes((now) =>
                    now.includes(t.id) ? now.filter((id) => id !== t.id) : [...now, t.id],
                  )
                }
              >
                {t.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        {error?.at === 'form' && (
          <p id="recommend-error" className={ui.alert} role="alert">
            {error.text}
          </p>
        )}
        <div className={styles.actions}>
          {aiKey && (
            <button
              ref={askRef}
              type="submit"
              className={`${ui.btnPrimary} ${styles.wait}`}
              aria-disabled={asking !== null}
            >
              AI에게 바로 추천받기
            </button>
          )}
          <button
            type={aiKey ? 'button' : 'submit'}
            className={aiKey ? ui.btnSecondary : ui.btnPrimary}
            aria-expanded={manual}
            onClick={aiKey ? () => cityReady() && setManual(true) : undefined}
          >
            프롬프트로 직접 물어보기
          </button>
          {asking && (
            <button
              type="button"
              className={ui.btnSecondary}
              onClick={() => {
                asking.abort()
                askRef.current?.focus()
              }}
            >
              그만두기
            </button>
          )}
        </div>
        <p role="status" className={ui.hint}>
          {asking
            ? '인터넷에서 카페를 찾는 중이에요. 1~2분 걸릴 수 있으니 이 화면을 열어 두세요.'
            : ''}
        </p>
        <p className={ui.hint}>
          {aiKey ? (
            <>
              {AI_TIERS[tier].label} 모델({aiModel.name})에게 물어요.{' '}
              <Link to="/settings">모델 바꾸기</Link>
            </>
          ) : (
            <>
              <Link to="/settings">설정</Link>에 OpenRouter API 키를 넣으면 앱에서 바로 추천받을
              수도 있어요.
            </>
          )}
        </p>
      </form>

      {manual && city.trim() && (
        <section className={`${ui.panel} ${styles.form}`} aria-labelledby="manual-title">
          <h2 id="manual-title" className={styles.sub}>
            Gemini나 Claude에게 직접 물어보기
          </h2>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="recommend-prompt">
              1. 프롬프트를 복사해 물어보세요
            </label>
            <textarea
              id="recommend-prompt"
              className={`${ui.input} ${styles.textarea}`}
              readOnly
              rows={6}
              value={prompt}
            />
          </div>
          <div className={styles.actions}>
            <button type="button" className={ui.btnPrimary} onClick={() => void copyPrompt()}>
              프롬프트 복사
            </button>
            <a
              className={ui.btnSecondary}
              href="https://gemini.google.com/app"
              target="_blank"
              rel="noreferrer"
            >
              Gemini 열기
            </a>
            <a
              className={ui.btnSecondary}
              href="https://claude.ai/new"
              target="_blank"
              rel="noreferrer"
            >
              Claude 열기
            </a>
          </div>
          <p role="status" className={ui.hint}>
            {copied?.prompt === prompt ? copied.text : ''}
          </p>
          <div className={ui.field}>
            <label className={ui.label} htmlFor="recommend-answer">
              2. 받은 답을 통째로 붙여 넣으세요
            </label>
            <textarea
              id="recommend-answer"
              className={`${ui.input} ${styles.textarea}`}
              rows={6}
              value={answer}
              aria-describedby={error?.at === 'answer' ? 'answer-error' : undefined}
              onChange={(e) => setAnswer(e.target.value)}
            />
          </div>
          {error?.at === 'answer' && (
            <p id="answer-error" className={ui.alert} role="alert">
              {error.text}
            </p>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={ui.btnPrimary}
              disabled={!answer.trim()}
              onClick={() => readAnswer(answer)}
            >
              추천 목록 보기
            </button>
            <label className={`${ui.btnSecondary} ${styles.file}`}>
              JSON 파일 고르기
              <input
                type="file"
                accept=".json,.txt,.md,application/json,text/plain"
                onChange={(e) => void pickFile(e)}
              />
            </label>
          </div>
        </section>
      )}

      {result && (
        <section className={styles.results} aria-labelledby="ideas-title">
          <h2 id="ideas-title" ref={resultRef} tabIndex={-1} className={styles.sub}>
            {COUNTRY_LABELS[result.country]} {result.city} 추천 {result.ideas.length}곳
          </h2>
          <p className={ui.notice}>
            AI가 찾은 내용이라 틀렸거나 문을 닫은 곳일 수 있어요. 담지 않을 곳은 체크를 풀고, 목록
            아래에서 한꺼번에 담으세요. 하나씩 지도에서 골라 담을 수도 있어요.
            {cost !== null && ` 이번 추천에 쓴 비용은 약 $${cost.toFixed(3)}예요.`}
          </p>
          <ul className={styles.list}>
            {result.ideas.map((idea) => (
              <li key={idea.name} className={styles.item}>
                <div className={styles.head}>
                  {!added[idea.name] && (
                    <label className={styles.check}>
                      <input
                        type="checkbox"
                        aria-label={`${idea.name} 한꺼번에 담기에 넣기`}
                        checked={!unchecked.includes(idea.name)}
                        disabled={saving}
                        onChange={(e) =>
                          setUnchecked(
                            e.target.checked
                              ? unchecked.filter((n) => n !== idea.name)
                              : [...unchecked, idea.name],
                          )
                        }
                      />
                    </label>
                  )}
                  <h3 className={styles.name} lang={jaLang(idea.name)}>
                    {idea.name}
                  </h3>
                </div>
                {(idea.nameKo || idea.area) && (
                  <p className={ui.hint}>{[idea.nameKo, idea.area].filter(Boolean).join(' · ')}</p>
                )}
                {idea.reason && <p>{idea.reason}</p>}
                {idea.menu && <p className={ui.hint}>대표 메뉴: {idea.menu}</p>}
                <div className={styles.actions}>
                  {added[idea.name] ? (
                    <span
                      ref={(el) => {
                        if (el && focusAdded.current) {
                          focusAdded.current = false
                          el.focus()
                        }
                      }}
                      tabIndex={-1}
                      className={styles.added}
                    >
                      {ADDED_LABEL[added[idea.name]]}
                    </span>
                  ) : (
                    <button
                      type="button"
                      ref={(el) => {
                        if (el) findRefs.current.set(idea.name, el)
                        else findRefs.current.delete(idea.name)
                      }}
                      className={`${ui.btnPrimary} ${styles.wait}`}
                      aria-label={`${idea.name} 지도에서 찾아 담기`}
                      aria-disabled={saving}
                      onClick={() => !saving && setFinding(idea)}
                    >
                      <Icon name="search" size={18} />
                      지도에서 찾아 담기
                    </button>
                  )}
                  {idea.url && (
                    <a href={idea.url} target="_blank" rel="noreferrer" className={styles.source}>
                      출처: {new URL(idea.url).hostname}
                    </a>
                  )}
                </div>
                {notes[idea.name] && (
                  <p className={notes[idea.name].error ? ui.alert : ui.hint}>
                    {notes[idea.name].text}
                    <FoundPlace place={notes[idea.name].place} />
                  </p>
                )}
                {picked === idea.name && (
                  <p
                    role={message?.error ? 'alert' : 'status'}
                    className={message?.error ? ui.alert : ui.hint}
                  >
                    {saving && !message ? '담는 중…' : message?.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            {(left.length > 0 || saving) && (
              <button
                type="button"
                className={`${ui.btnPrimary} ${styles.bulk}`}
                aria-disabled={saving || chosen.length === 0}
                onClick={() => void saveChosen()}
              >
                체크한 {chosen.length}곳 한꺼번에 담기
              </button>
            )}
            {left.length > 1 && (
              <button
                type="button"
                className={`${ui.btnSecondary} ${styles.bulk}`}
                aria-disabled={saving}
                onClick={() =>
                  !saving && setUnchecked(chosen.length > 0 ? left.map((idea) => idea.name) : [])
                }
              >
                {chosen.length > 0 ? '모두 해제' : '모두 선택'}
              </button>
            )}
            <Link className={ui.btnSecondary} to="/wishlist">
              담은 목록 보기
            </Link>
          </div>
          <p ref={bulkRef} tabIndex={-1} role="status" className={styles.bulkText}>
            {bulkText}
          </p>
        </section>
      )}

      {finding && result && (
        <CafePicker
          purpose="wishlist"
          initial={{
            country: result.country,
            query: finding.query,
            name: finding.name,
            alias: finding.nameKo,
          }}
          onClose={() => setFinding(null)}
          onPick={(choice) => void save(finding, choice)}
        />
      )}
    </div>
  )
}

function FoundPlace({ place }: { place?: PlaceResult }) {
  if (!place) return null
  const google = place.provider === 'google'
  return (
    <>
      <span lang={google ? 'ja' : undefined}>
        {place.name} · {place.roadAddress ?? place.address}
      </span>
      {google && <span translate="no"> (Google Maps)</span>}
    </>
  )
}

import { type FormEvent, useEffect, useRef, useState } from 'react'
import ui from '../../components/ui.module.css'
import styles from '../settings/SettingsPage.module.css'
import {
  AI_TIER_KEYS,
  AI_TIERS,
  AiError,
  type AiModel,
  type AiTier,
  findAiModel,
  readAiKey,
  readAiModels,
  readAiTier,
  removeAiKey,
  saveAiKey,
  saveAiModel,
  saveAiTier,
} from './openrouter'

/** 설정의 AI 기능(카페 추천, 라벨 읽기): OpenRouter 키와 모델 (구현 계획 9-2). 키는 브라우저를 닫을 때까지만 둡니다 */
export function AiSection({ userId }: { userId: string }) {
  const [hasKey, setHasKey] = useState(() => readAiKey(userId) !== null)
  const [draft, setDraft] = useState('')
  const [tier, setTier] = useState(readAiTier)
  const [models, setModels] = useState(readAiModels)
  const [editing, setEditing] = useState<AiTier | null>(null)
  const [modelMessage, setModelMessage] = useState('')
  const editRefs = useRef<Partial<Record<AiTier, HTMLButtonElement | null>>>({})

  function closeForm(t: AiTier) {
    setEditing(null)
    editRefs.current[t]?.focus()
  }

  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  function save(e: FormEvent) {
    e.preventDefault()
    const key = draft.trim()
    // 헤더에 넣을 수 없는 글자(한글, 줄바꿈 등)가 섞이면 요청 자체가 되지 않습니다
    if (!/^[\x21-\x7e]+$/.test(key))
      return setMessage({ text: 'API 키를 빈칸 없이 그대로 붙여 넣어 주세요.', error: true })
    if (!saveAiKey(userId, key))
      return setMessage({ text: '이 브라우저에는 키를 저장할 수 없어요.', error: true })
    setDraft('')
    setHasKey(true)
    setMessage({ text: 'API 키를 저장했어요. 브라우저를 닫으면 지워져요.' })
  }

  function pick(next: AiTier) {
    setTier(next)
    saveAiTier(next)
  }

  return (
    <section className={`${ui.panel} ${styles.section}`} aria-labelledby="ai-title">
      <h2 id="ai-title" className={styles.sectionTitle}>
        AI 기능
      </h2>
      <p className={styles.help} id="ai-help">
        OpenRouter API 키를 넣으면 AI에게 카페를 바로 추천받고, 자세한 기록에서 원두 라벨 사진으로
        칸을 채울 수 있어요. 쓴 만큼 OpenRouter에서 요금이 나가요. 키는 이 탭에만 두고, 탭이나
        브라우저를 닫거나 로그아웃하면 지워요.{' '}
        <a href="https://openrouter.ai/settings/keys" target="_blank" rel="noreferrer">
          키 만들기 (OpenRouter)
        </a>
      </p>
      <form className={styles.aiKey} onSubmit={save}>
        <label className={ui.label} htmlFor="ai-key">
          OpenRouter API 키
        </label>
        <input
          id="ai-key"
          className={ui.input}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={hasKey ? '저장됨 · 바꾸려면 새 키를 넣어 주세요' : 'sk-or-…'}
          aria-describedby="ai-help"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className={styles.aiActions}>
          <button type="submit" className={ui.btnSecondary}>
            키 저장
          </button>
          {hasKey && (
            <button
              type="button"
              className={ui.btnSecondary}
              onClick={() => {
                removeAiKey(userId)
                setHasKey(false)
                setMessage({ text: 'API 키를 지웠어요.' })
              }}
            >
              키 지우기
            </button>
          )}
        </div>
      </form>
      {message && (
        <p
          role={message.error ? 'alert' : 'status'}
          className={message.error ? ui.alert : styles.help}
        >
          {message.text}
        </p>
      )}
      <fieldset className={styles.qualityList}>
        <legend className={styles.srOnly}>AI 모델</legend>
        {AI_TIER_KEYS.map((t) => (
          <div key={t} className={styles.aiModel}>
            <label className={styles.qualityItem}>
              <input
                type="radio"
                name="ai-tier"
                value={t}
                checked={tier === t}
                onChange={() => pick(t)}
              />
              <span>
                <span className={styles.rowTitle}>{AI_TIERS[t].label}</span>
                <span className={styles.qualityDetail}>
                  {models[t].name} · 100만 토큰당 입력/출력 {models[t].price} (카페 추천은 웹 검색
                  요금 별도)
                </span>
              </span>
            </label>
            <button
              type="button"
              ref={(el) => {
                editRefs.current[t] = el
              }}
              className={ui.btnSecondary}
              aria-label={`${AI_TIERS[t].label} 모델 바꾸기`}
              aria-expanded={editing === t}
              onClick={() => setEditing(editing === t ? null : t)}
            >
              모델 바꾸기
            </button>
            {editing === t && (
              <ModelForm
                tier={t}
                current={models[t]}
                onSaved={(name) => {
                  setModels(readAiModels())
                  setModelMessage(`${AI_TIERS[t].label} 모델을 ${name}(으)로 바꿨어요.`)
                  closeForm(t)
                }}
                onCancel={() => closeForm(t)}
              />
            )}
          </div>
        ))}
      </fieldset>
      {modelMessage && (
        <p role="status" className={styles.help}>
          {modelMessage}
        </p>
      )}
    </section>
  )
}

/** 모델 ID를 적으면 OpenRouter 목록에서 확인하고 이름과 가격을 채워 저장합니다 */
function ModelForm({
  tier,
  current,
  onSaved,
  onCancel,
}: {
  tier: AiTier
  current: AiModel
  onSaved: (name: string) => void
  onCancel: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(current.model)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => input.current?.select(), [])

  function store(model: AiModel | null) {
    if (saveAiModel(tier, model)) onSaved((model ?? AI_TIERS[tier]).name)
    else setError('이 브라우저에는 모델을 저장할 수 없어요.')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (checking) return
    setError(null)
    setChecking(true)
    try {
      const model = await findAiModel(text)
      // 확인하는 사이 닫았으면 저장하지 않습니다
      if (input.current) store(model)
    } catch (err) {
      if (!(err instanceof AiError)) throw err
      setError(err.message)
      input.current?.focus()
    } finally {
      setChecking(false)
    }
  }

  return (
    <form className={styles.aiKey} onSubmit={(e) => void submit(e)}>
      <label className={ui.label} htmlFor="ai-model">
        {AI_TIERS[tier].label} 모델 ID
      </label>
      <input
        ref={input}
        id="ai-model"
        className={ui.input}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        readOnly={checking}
        value={text}
        aria-invalid={error !== null || undefined}
        aria-describedby={error ? 'ai-model-error ai-model-help' : 'ai-model-help'}
        onChange={(e) => {
          setError(null)
          setText(e.target.value)
        }}
      />
      {error && (
        <p id="ai-model-error" role="alert" className={ui.alert}>
          {error}
        </p>
      )}
      <p id="ai-model-help" className={styles.help}>
        <a href="https://openrouter.ai/models" target="_blank" rel="noreferrer">
          OpenRouter 모델 목록
        </a>
        에서 모델 ID나 페이지 주소를 복사해 붙여 넣으세요. 이름과 가격은 저절로 채워져요.{' '}
        <span translate="no">~openai/gpt-luna-latest</span>처럼 ‘~’로 시작해 ‘-latest’로 끝나는 ID는
        늘 최신 모델을 써요.
      </p>
      <div className={styles.aiActions}>
        <button type="submit" className={ui.btnPrimary} aria-disabled={checking || undefined}>
          {checking ? '확인하는 중…' : '모델 저장'}
        </button>
        {current.model !== AI_TIERS[tier].model && (
          <button type="button" className={ui.btnSecondary} onClick={() => store(null)}>
            처음 모델로 되돌리기
          </button>
        )}
        <button type="button" className={ui.btnSecondary} onClick={onCancel}>
          취소
        </button>
      </div>
    </form>
  )
}

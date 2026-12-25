import { type FormEvent, useState } from 'react'
import ui from '../../components/ui.module.css'
import styles from '../settings/SettingsPage.module.css'
import {
  AI_TIER_KEYS,
  AI_TIERS,
  type AiTier,
  readAiKey,
  readAiTier,
  removeAiKey,
  saveAiKey,
  saveAiTier,
} from './openrouter'

/** 설정의 카페 추천 AI: OpenRouter 키와 모델 (구현 계획 9-2). 이 기기에만 저장합니다 */
export function AiSection({ userId }: { userId: string }) {
  const [hasKey, setHasKey] = useState(() => readAiKey(userId) !== null)
  const [draft, setDraft] = useState('')
  const [tier, setTier] = useState(readAiTier)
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
    setMessage({ text: 'API 키를 이 기기에 저장했어요.' })
  }

  function pick(next: AiTier) {
    setTier(next)
    saveAiTier(next)
  }

  return (
    <section className={`${ui.panel} ${styles.section}`} aria-labelledby="ai-title">
      <h2 id="ai-title" className={styles.sectionTitle}>
        카페 추천 AI
      </h2>
      <p className={styles.help} id="ai-help">
        OpenRouter API 키를 넣으면 가 보고 싶은 카페에서 AI에게 바로 추천받을 수 있어요. 쓴 만큼
        OpenRouter에서 요금이 나가요. 키는 이 기기에만 저장하고 로그아웃하면 지워요.{' '}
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
        <legend className={styles.srOnly}>추천에 쓸 AI 모델</legend>
        {AI_TIER_KEYS.map((t) => (
          <label key={t} className={styles.qualityItem}>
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
                {AI_TIERS[t].name} · 100만 토큰당 입력/출력 {AI_TIERS[t].price} (웹 검색 요금 별도)
              </span>
            </span>
          </label>
        ))}
      </fieldset>
    </section>
  )
}

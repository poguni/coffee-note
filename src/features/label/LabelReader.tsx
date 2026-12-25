import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import ui from '../../components/ui.module.css'
import { PhotoError, photoForAi } from '../../lib/photo'
import { useAuth } from '../auth/AuthContext'
import { AiError, askAi, readAiKey, readAiModels, readAiTier } from '../recommend/openrouter'
import type { BeanDraft } from '../visit/api'
import styles from '../visit/VisitEditPage.module.css'
import { buildLabelPrompt, fillBean, LabelParseError, parseLabel } from './label'

/**
 * 원두 라벨 사진으로 원두 칸 채우기 (PRD P-06). 빈칸만 채우고, 저장은 사용자가 확인한 뒤 직접 합니다.
 * 사진은 AI에게만 보내고 기록에는 넣지 않습니다.
 */
export function LabelReader({
  bean,
  drinkName,
  loadPhoto,
  onFill,
}: {
  bean: BeanDraft
  drinkName: string
  /** 이 방문에 올려 둔 원두 카드 사진. 없으면 undefined */
  loadPhoto?: () => Promise<Blob>
  /** 빈칸을 채운 원두 전체 */
  onFill: (bean: BeanDraft) => void
}) {
  const { user } = useAuth()
  const [key] = useState(() => (user ? readAiKey(user.id) : null))
  const [asking, setAsking] = useState<AbortController | null>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const mainRef = useRef<HTMLButtonElement>(null)
  // 읽는 동안 직접 적은 칸을 덮어쓰지 않게, 답이 온 때의 값을 봅니다
  const latest = useRef(bean)
  useEffect(() => {
    latest.current = bean
  }, [bean])
  // 화면을 떠나거나 다른 원두로 바꾸면 묻던 것을 멈춥니다
  useEffect(() => () => asking?.abort(), [asking])

  if (!key)
    return (
      <p className={styles.chipHint}>
        <Link to="/settings">설정</Link>에 OpenRouter API 키를 넣으면 라벨 사진으로 아래 칸을 채울
        수 있어요.
      </p>
    )

  async function read(load: () => Promise<Blob>) {
    const controller = new AbortController()
    const { signal } = controller
    setAsking(controller)
    setMessage(null)
    mainRef.current?.focus()
    try {
      const image = await photoForAi(await load())
      if (signal.aborted) return
      const { text, cost } = await askAi(buildLabelPrompt(drinkName), {
        key: key!,
        model: readAiModels()[readAiTier()].model,
        signal,
        image,
      })
      if (signal.aborted) return
      const { patch, filled, kept } = fillBean(latest.current, parseLabel(text))
      if (filled.length) onFill({ ...latest.current, ...patch })
      const found = filled.length
        ? `${filled.join(', ')} 칸을 채웠어요. 사진과 맞는지 확인해 주세요.`
        : kept.length
          ? '새로 채울 빈칸이 없어요.'
          : '사진에서 새로 채울 원두 정보를 찾지 못했어요. 글자가 잘 보이게 다시 찍어 보세요.'
      setMessage({
        text: [
          found,
          kept.length > 0 && `이미 적은 칸(${kept.join(', ')})은 사진과 달라도 그대로 두었어요.`,
          cost !== null && `쓴 비용은 약 $${cost.toFixed(4)}예요.`,
        ]
          .filter(Boolean)
          .join(' '),
      })
    } catch (e) {
      if (signal.aborted) return
      const known = e instanceof AiError || e instanceof PhotoError || e instanceof LabelParseError
      if (!known) console.error(e)
      setMessage({
        text: known ? e.message : '사진을 읽지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
        error: true,
      })
    } finally {
      setAsking((now) => (now === controller ? null : now))
    }
  }

  return (
    <div className={styles.fieldset}>
      <div className={styles.beanActions}>
        <button
          ref={mainRef}
          type="button"
          className={ui.btnSecondary}
          onClick={() => (asking ? setAsking(null) : fileRef.current?.click())}
        >
          {asking ? '그만두기' : '라벨 사진으로 채우기'}
        </button>
        {loadPhoto && !asking && (
          <button type="button" className={ui.btnSecondary} onClick={() => void read(loadPhoto)}>
            올린 원두 카드 사진으로 채우기
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          aria-label="원두 라벨 사진"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void read(async () => file)
          }}
        />
      </div>
      <p className={styles.chipHint}>
        원두 카드·봉투·메뉴판 사진을 AI가 읽어 빈칸을 채워요. 사진은 OpenRouter로 보내고 기록에는
        넣지 않아요. 쓴 만큼 요금이 나가요.
      </p>
      <p role="status" className={asking || (message && !message.error) ? ui.notice : 'sr-only'}>
        {asking ? '사진에서 원두 정보를 읽는 중이에요…' : !message?.error && message?.text}
      </p>
      {message?.error && (
        <p role="alert" className={ui.alert}>
          {message.text}
        </p>
      )}
    </div>
  )
}

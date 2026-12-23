import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { glossaryTerm } from '../../content/glossary'
import { useCountHelp } from '../../features/glossary/helpCounts'
import { MyNote } from '../../features/glossary/MyNote'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { helpForTerm, type HelpContent } from './help'
import styles from './HelpSheet.module.css'

/** 테마별 머리말 (DESIGN.md 6.4: roastery 손글씨 / lab 정의·측정법 / kissaten 커피 회화집) */
const HEADINGS: Record<Theme, { kicker: string | null; mean: string | null; how: string }> = {
  roastery: { kicker: null, mean: null, how: '이렇게 느껴 보세요' },
  lab: { kicker: 'NOTE', mean: '정의', how: '측정법' },
  kissaten: { kicker: '커피 회화집', mean: null, how: '이렇게 느껴 보세요' },
}

/**
 * 시트를 연 버튼. 닫으면 이 버튼으로 초점을 돌려줍니다.
 * Safari는 버튼을 눌러도 초점을 주지 않아 document.activeElement로는 알 수 없으므로, 누를 때 기억해 둡니다.
 */
let lastOpener: HTMLElement | null = null

/** 도움말 버튼 (DESIGN.md 6.7): 32px 원, 터치 영역 44px. roastery·kissaten은 i, lab은 ? */
export function HelpButton({
  label,
  open,
  onClick,
}: {
  label: string
  open?: boolean
  onClick: () => void
}) {
  const { theme } = useTheme()
  return (
    <button
      type="button"
      className={styles.helpBtn}
      aria-label={`${label} 도움말 열기`}
      aria-haspopup="dialog"
      aria-expanded={open || undefined}
      data-open={open || undefined}
      onClick={(e) => {
        lastOpener = e.currentTarget
        onClick()
      }}
    >
      <span aria-hidden="true">{theme === 'lab' ? '?' : 'i'}</span>
    </button>
  )
}

/** 기록 상세의 용어: 점선 밑줄, 누르면 도움말 시트 (PRD 6.2) */
export function TermButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles.term}
      aria-haspopup="dialog"
      onClick={(e) => {
        lastOpener = e.currentTarget
        onClick()
      }}
    >
      {children}
    </button>
  )
}

/** 바디 단계 그림: 우유 농도가 다른 컵(roastery·kissaten), 점도가 다른 시험관(lab) */
function BodyPictures({ current }: { current: number | null }) {
  const { theme } = useTheme()
  return (
    <div className={styles.pictures} aria-hidden="true">
      {[0.15, 0.35, 0.55, 0.75, 1].map((opacity, i) => (
        <svg
          key={i}
          width="30"
          height="38"
          viewBox="0 0 30 38"
          data-on={current === i + 1 || undefined}
        >
          {theme === 'lab' ? (
            <>
              <path d="M10 2 V30 a5 5 0 0 0 10 0 V2" fill="none" stroke="currentColor" />
              <path
                d={`M10 ${30 - (i + 1) * 4} V30 a5 5 0 0 0 10 0 V${30 - (i + 1) * 4} Z`}
                fill="currentColor"
                opacity={opacity}
              />
            </>
          ) : (
            <>
              <path d="M5 8 L8 34 H22 L25 8 Z" fill="currentColor" opacity={opacity} />
              <path d="M5 8 L8 34 H22 L25 8" fill="none" stroke="currentColor" />
            </>
          )}
        </svg>
      ))}
    </div>
  )
}

/**
 * 용어 도움말 시트 (PRD 6.3, DESIGN.md 6.4). 모바일은 아래에서 올라오는 시트, 데스크톱은 오른쪽에 펼친 판입니다.
 * 기록 중인 내용은 그대로 두고, 어두운 막·✕·Esc로 닫으면 연 ⓘ 버튼으로 초점이 돌아갑니다.
 * 관련 용어를 누르면 시트 안에서 그 용어로 바뀝니다. 현재 단계 강조는 처음 연 항목에만 적용합니다.
 */
export function HelpSheet({
  content,
  current = null,
  onClose,
}: {
  content: HelpContent
  /** 지금 기록에 매긴 단계 (1~5) */
  current?: number | null
  onClose: () => void
}) {
  const { theme } = useTheme()
  const ref = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const closeRef = useRef(onClose)
  const [shown, setShown] = useState(content)
  const heading = HEADINGS[theme]
  useCountHelp(shown.termId)
  const isOriginal = shown.id === content.id
  const level = isOriginal ? current : null

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = lastOpener ?? (document.activeElement as HTMLElement | null)
    lastOpener = null
    if (!dialog.open) dialog.showModal()
    titleRef.current?.focus()
    const onCancel = (e: Event) => {
      e.preventDefault()
      closeRef.current()
    }
    // 어두운 막(대화상자 바깥)을 누르고 뗐을 때만 닫습니다 (시트 안에서 글자를 끌다 막 위에서 놓은 것은 제외)
    let downOnBackdrop = false
    const onDown = (e: PointerEvent) => {
      downOnBackdrop = e.target === dialog
    }
    const onClick = (e: MouseEvent) => {
      if (e.target === dialog && downOnBackdrop) closeRef.current()
    }
    dialog.addEventListener('cancel', onCancel)
    dialog.addEventListener('pointerdown', onDown)
    dialog.addEventListener('click', onClick)
    return () => {
      dialog.removeEventListener('cancel', onCancel)
      dialog.removeEventListener('pointerdown', onDown)
      dialog.removeEventListener('click', onClick)
      if (dialog.open) dialog.close()
      if (opener?.isConnected) opener.focus()
    }
  }, [])

  // 관련 용어로 바꾸면 제목으로 초점을 옮겨 새 내용부터 읽게 합니다
  useEffect(() => {
    titleRef.current?.focus()
  }, [shown.id])

  // 문서 끝에 그려, 데스크톱 홈 패널 같은 다른 영역(aria-live 등) 안에 들어가지 않게 합니다
  return createPortal(
    // 화면 낭독기에는 "바디 도움말"처럼 읽힙니다 (DESIGN.md 7장)
    <dialog
      ref={ref}
      className={styles.sheet}
      aria-label={`${shown.title} 도움말`}
      data-term={shown.id}
    >
      <div className={styles.card}>
        <span className={styles.grip} aria-hidden="true" />
        <header className={styles.head}>
          <div>
            {heading.kicker && <p className={styles.kicker}>{heading.kicker}</p>}
            <h2 ref={titleRef} tabIndex={-1} className={styles.title}>
              {shown.title} <span className={styles.alt}>{shown.alt}</span>
            </h2>
          </div>
          <button type="button" className={styles.close} aria-label="도움말 닫기" onClick={onClose}>
            ✕
          </button>
        </header>

        <section className={styles.block}>
          {heading.mean && <h3 className={styles.label}>{heading.mean}</h3>}
          <p className={styles.summary}>{shown.summary}</p>
        </section>

        <section className={styles.block}>
          <h3 className={`${styles.label} ${styles.how}`}>{heading.how}</h3>
          <p>{shown.howTo}</p>
        </section>

        {shown.levels && (
          <section className={styles.block} aria-label="단계 기준">
            {shown.id === 'body' && <BodyPictures current={level} />}
            <ol className={styles.levels}>
              {shown.levels.map((text, i) => (
                <li
                  key={i}
                  className={styles.level}
                  data-current={level === i + 1 || undefined}
                  aria-current={level === i + 1 ? 'true' : undefined}
                >
                  <b>{i + 1}</b>
                  <span>{text}</span>
                  {level === i + 1 && <span className="sr-only">(지금 고른 단계)</span>}
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className={styles.block}>
          <h3 className={styles.label}>헷갈리기 쉬운 점</h3>
          <p>{shown.tip}</p>
        </section>

        {shown.termId && (
          <MyNote termId={shown.termId}>
            {(text) => (
              <section className={styles.block}>
                <h3 className={styles.label}>내 기록에서는</h3>
                <p>{text}</p>
              </section>
            )}
          </MyNote>
        )}

        {shown.related.length > 0 && (
          <section className={styles.block}>
            <h3 className={styles.label}>관련 용어</h3>
            <div className={styles.related}>
              {shown.related.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={styles.relatedBtn}
                  onClick={() => {
                    const t = glossaryTerm(r.id)
                    if (t) setShown(helpForTerm(t))
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </section>
        )}
        {!isOriginal && (
          <button type="button" className={styles.back} onClick={() => setShown(content)}>
            ← {content.title} 도움말로 돌아가기
          </button>
        )}

        {shown.jpPhrase && (
          <section className={`${styles.block} ${styles.phrase}`}>
            <h3 className={styles.label}>일본 카페에서</h3>
            <p lang="ja" className={styles.ja}>
              {shown.jpPhrase.ja}
            </p>
            <p className={styles.read}>[{shown.jpPhrase.read}]</p>
            <p>{shown.jpPhrase.ko}</p>
          </section>
        )}
      </div>
    </dialog>,
    document.body,
  )
}

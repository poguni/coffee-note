import { useEffect, useId, useRef, useState } from 'react'
import { Dialog } from '../../components/Dialog/Dialog'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { NOTE_EXAMPLES } from '../../content/noteExamples'
import styles from './CafePicker.module.css'

/** 한 줄 감상 칸의 maxLength */
const NOTE_MAX = 200

/** 한 줄 감상 예시 문장: 고르면 감상 칸에 넣고, 바로 고쳐 쓸 수 있게 그 칸으로 초점을 옮깁니다 */
export function NoteExamples({
  inputId,
  value,
  onChange,
}: {
  /** 감상 칸의 id */
  inputId: string
  value: string
  onChange: (note: string) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const picked = useRef(false)

  // 창이 닫히며 버튼으로 돌아간 초점을 감상 칸의 끝으로 옮깁니다
  useEffect(() => {
    if (open || !picked.current) return
    picked.current = false
    const input = document.getElementById(inputId) as HTMLTextAreaElement
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
  }, [open, inputId])

  const tooLong = (s: string) => value.trim().length + 1 + s.length > NOTE_MAX

  function pick(sentence: string) {
    // 이미 쓴 글은 지우지 않고 뒤에 붙입니다
    onChange([value.trim(), sentence].filter(Boolean).join(' '))
    picked.current = true
    setOpen(false)
  }

  return (
    <div>
      <button type="button" className={ui.btnSecondary} onClick={() => setOpen(true)}>
        예시 문장에서 고르기
      </button>
      {open && (
        <Dialog labelledBy={id} onClose={() => setOpen(false)}>
          <div className={styles.wrap}>
            <header className={styles.header}>
              <button
                type="button"
                className={styles.iconBtn}
                aria-label="예시 문장 닫기"
                onClick={() => setOpen(false)}
              >
                <Icon name="close" />
              </button>
              <h2 id={id} className={styles.title}>
                한 줄 감상 예시
              </h2>
            </header>
            <p className={ui.hint}>
              비슷한 느낌의 문장을 누르면 감상 칸에 들어가요. 그다음 내 말로 고쳐 보세요.
            </p>
            {NOTE_EXAMPLES.some((g) => g.sentences.some(tooLong)) && (
              <p className={ui.notice}>
                감상은 {NOTE_MAX}자까지 적을 수 있어요. 흐린 문장은 넣으면 넘쳐서 고를 수 없어요.
              </p>
            )}
            {NOTE_EXAMPLES.map((group) => (
              <section key={group.title} aria-label={group.title}>
                <h3 className={styles.sub}>{group.title}</h3>
                <p className={styles.exampleHint}>{group.hint}</p>
                <ul className={styles.list}>
                  {group.sentences.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        className={styles.item}
                        disabled={tooLong(s)}
                        onClick={() => pick(s)}
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Dialog>
      )}
    </div>
  )
}

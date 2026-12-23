import { useEffect, useId, useRef, useState } from 'react'
import { Chip } from '../../components/Chip/Chip'
import { Dialog } from '../../components/Dialog/Dialog'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { flavorColor, MAX_FLAVOR_TAGS } from '../../content/flavors'
import { FIRST_QUESTION, TASTE_QUESTIONS } from '../../content/tasteQuestions'
import picker from '../record/CafePicker.module.css'
import styles from './VisitEditPage.module.css'

/** 질문형 맛 표현 도우미 (PRD E-08): 질문에 답하면 향미 태그를 추천하고, 고른 것만 더합니다 */
export function TasteHelper({
  picked,
  onAdd,
  onClose,
}: {
  /** 이미 고른 향미 (추천에서 뺌) */
  picked: string[]
  onAdd: (tags: string[]) => void
  onClose: () => void
}) {
  const id = useId()
  const room = MAX_FLAVOR_TAGS - picked.length
  /** 지나온 질문들 (마지막이 지금 질문) */
  const [path, setPath] = useState([FIRST_QUESTION])
  /** 추천한 태그 (답을 끝까지 골랐을 때) */
  const [found, setFound] = useState<string[] | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  const stepRef = useRef<HTMLHeadingElement>(null)
  const question = TASTE_QUESTIONS[path[path.length - 1]]

  // 질문이 바뀌면 누른 버튼이 사라지므로 새 질문으로 초점을 옮깁니다
  const step = `${path.join('/')}${found ? '/done' : ''}`
  const firstStep = useRef(step)
  useEffect(() => {
    if (firstStep.current !== step) stepRef.current?.focus()
    firstStep.current = ''
  }, [step])

  const back = () => {
    if (found) setFound(null)
    else setPath((p) => p.slice(0, -1))
    setChosen([])
  }

  return (
    <Dialog labelledBy={id} onClose={onClose}>
      <div className={picker.wrap}>
        <header className={picker.header}>
          <button
            type="button"
            className={picker.iconBtn}
            aria-label="맛 표현 도우미 닫기"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
          <h2 id={id} className={picker.title}>
            질문으로 향미 찾기
          </h2>
        </header>
        <h3 ref={stepRef} tabIndex={-1} className={styles.question}>
          {!found
            ? question.text
            : found.length
              ? '이런 향미는 어때요?'
              : '추천할 향미를 이미 모두 골랐어요'}
        </h3>
        {found ? (
          found.length > 0 && (
            <>
              <p className={ui.hint} role="status">
                {chosen.length >= room
                  ? `향미는 모두 ${MAX_FLAVOR_TAGS}개까지 고를 수 있어 더 고를 수 없어요.`
                  : '맞는 것만 골라 주세요. 여러 개도 괜찮아요.'}
              </p>
              <div className={styles.chips} role="group" aria-label="추천 향미">
                {found.map((t) => (
                  <Chip
                    key={t}
                    color={flavorColor(t)}
                    pressed={chosen.includes(t)}
                    onToggle={() =>
                      setChosen((prev) =>
                        prev.includes(t)
                          ? prev.filter((x) => x !== t)
                          : prev.length < room
                            ? [...prev, t]
                            : prev,
                      )
                    }
                  >
                    {t}
                  </Chip>
                ))}
              </div>
              <button
                type="button"
                className={ui.btnPrimary}
                disabled={!chosen.length}
                onClick={() => onAdd(chosen)}
              >
                고른 향미 더하기
              </button>
            </>
          )
        ) : (
          <ul className={picker.list}>
            {question.answers.map((a) => (
              <li key={a.label}>
                <button
                  type="button"
                  className={picker.item}
                  onClick={() =>
                    'next' in a
                      ? setPath((p) => [...p, a.next])
                      : setFound(a.tags.filter((t) => !picked.includes(t)))
                  }
                >
                  <span className={picker.itemName}>{a.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {(found || path.length > 1) && (
          <button type="button" className={ui.btnSecondary} onClick={back}>
            앞 질문으로
          </button>
        )}
      </div>
    </Dialog>
  )
}

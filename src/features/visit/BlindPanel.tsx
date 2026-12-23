import { useRef } from 'react'
import ui from '../../components/ui.module.css'
import { BlindResult } from '../drink/BlindResult'
import { feltBlind, type DrinkDraft } from './api'
import styles from './VisitEditPage.module.css'

/** 블라인드 기록 (PRD E-07): 컵 노트를 가린 채 향미를 고르고, 공개해서 비교합니다 */
export function BlindPanel({
  drink,
  hideNotes,
  onChange,
}: {
  drink: DrinkDraft
  hideNotes: boolean
  onChange: (patch: Partial<DrinkDraft>) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // 누른 버튼이 다른 내용으로 바뀌므로 이 칸으로 초점을 옮깁니다
  const change = (patch: Partial<DrinkDraft>) => {
    onChange(patch)
    ref.current?.focus()
  }

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="group"
      aria-label="컵 노트 가리고 고르기"
      className={styles.blind}
    >
      {drink.blindFrom ? (
        <>
          <p className={ui.notice}>
            로스터 컵 노트를 가렸어요. 느낀 향미를 먼저 고른 뒤 공개해서 비교해 보세요.
            {drink.blindFrom.length > 0 &&
              ` 이미 골라 둔 향미 ${drink.blindFrom.length}개는 비교에서 빼요.`}
          </p>
          <div className={styles.beanActions}>
            <button
              type="button"
              className={ui.btnPrimary}
              disabled={!feltBlind(drink).length}
              onClick={() => change({ blindFrom: null, blindTags: feltBlind(drink) })}
            >
              공개하고 비교하기
            </button>
            <button
              type="button"
              className={ui.btnSecondary}
              onClick={() => change({ blindFrom: null })}
            >
              그만두기
            </button>
          </div>
        </>
      ) : drink.blindTags.length ? (
        <>
          {hideNotes ? (
            <p className={ui.notice}>같은 원두를 쓰는 다른 잔에서 고르는 중이라 비교를 가렸어요.</p>
          ) : (
            <BlindResult blindTags={drink.blindTags} notes={drink.bean.roasterNotes} />
          )}
          <button type="button" className={styles.clear} onClick={() => change({ blindTags: [] })}>
            비교 기록 지우기
          </button>
        </>
      ) : (
        <button
          type="button"
          className={ui.btnSecondary}
          onClick={() => change({ blindFrom: drink.flavorTags })}
        >
          컵 노트 가리고 먼저 고르기
        </button>
      )}
    </div>
  )
}

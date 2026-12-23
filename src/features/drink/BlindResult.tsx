import styles from './BlindResult.module.css'
import { blindSummary, compareBlind, type MatchLevel } from './blind'

const LEVEL_TEXT: Record<MatchLevel, string> = {
  exact: '같아요',
  near: '같은 계열',
  none: '이번엔 못 느낌',
}

/** 블라인드로 고른 향미와 로스터 컵 노트의 비교 (PRD E-07) */
export function BlindResult({ blindTags, notes }: { blindTags: string[]; notes: string[] }) {
  const result = compareBlind(blindTags, notes)
  return (
    <div className={styles.result}>
      {notes.length > 0 ? (
        <>
          <p className={styles.summary}>{blindSummary(result)}</p>
          <ul className={styles.notes} aria-label="컵 노트 비교">
            {result.notes.map(({ note, level }) => (
              <li key={note} data-level={level}>
                <span>{note}</span>
                <span className={styles.level}>{LEVEL_TEXT[level]}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>원두 정보에 로스터 컵 노트를 적으면 비교해 보여 드려요.</p>
      )}
      <p className={styles.felt}>컵 노트를 보기 전에 고른 향미: {blindTags.join(', ')}</p>
    </div>
  )
}

import ui from '../../components/ui.module.css'
import type { DrinkRecord } from '../record/types'
import { LIKED_STARS, MIN_LIKED, profileSentence, tasteProfile, type TraitKind } from './profile'
import styles from './TastePage.module.css'

const KIND_LABEL: Record<TraitKind, string> = {
  origin: '산지',
  process: '가공 방식',
  roast: '로스팅',
  flavor: '향미',
}

/** 내 취향 프로필 (PRD A-02): 높은 점수를 준 커피의 공통점을 한 문장과 근거로 */
export function ProfileSection({ records }: { records: DrinkRecord[] }) {
  const { liked, traits } = tasteProfile(records)
  const sentence = profileSentence(traits)
  return (
    <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="profile-title">
      <h2 id="profile-title" className={styles.rankTitle}>
        내가 좋아하는 커피
      </h2>
      {sentence ? (
        <>
          <p className={styles.sentence}>{sentence}</p>
          <ul className={styles.traits}>
            {traits.map((t) => (
              <li key={`${t.kind}-${t.label}`} className={styles.trait}>
                <span className={styles.traitKind}>{KIND_LABEL[t.kind]}</span>
                <span className={styles.traitLabel}>{t.label}</span>
                <span className={styles.count}>
                  {t.of}잔 중 {t.liked}잔 · 평균 {t.avgStars.toFixed(1)}
                </span>
              </li>
            ))}
          </ul>
          <p className={styles.empty}>
            {LIKED_STARS}점 이상 준 커피의 공통점이에요. 자세한 기록이 쌓일수록 정확해져요.
          </p>
        </>
      ) : (
        <p className={styles.empty}>
          {liked < MIN_LIKED
            ? `${LIKED_STARS}점 이상 준 커피 ${MIN_LIKED}잔에 원두 정보나 향미를 적으면 내 취향을 한 문장으로 알려 드려요. 지금은 ${liked}잔이에요.`
            : '좋아하는 커피가 다양해서 아직 뚜렷한 공통점이 없어요. 기록이 더 쌓이면 다시 볼게요.'}
        </p>
      )}
    </section>
  )
}

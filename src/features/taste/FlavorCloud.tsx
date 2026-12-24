import { Link } from 'react-router'
import ui from '../../components/ui.module.css'
import { flavorColor } from '../../content/flavors'
import type { DrinkRecord } from '../record/types'
import { flavorCloud } from './stats'
import styles from './TastePage.module.css'

/** 향미 워드 클라우드 (PRD A-03): 자주 고른 향미일수록 큰 글자. 누르면 그 향미의 기록을 봅니다 */
export function FlavorCloud({ records }: { records: DrinkRecord[] }) {
  const tags = flavorCloud(records)
  if (tags.length === 0) return null
  return (
    <section className={`${ui.panel} ${styles.rank}`} aria-labelledby="cloud-title">
      <h2 id="cloud-title" className={styles.rankTitle}>
        향미 구름
      </h2>
      <ul className={styles.cloud}>
        {tags.map((t) => (
          <li key={t.tag}>
            <Link
              to={`/records?${new URLSearchParams({ flavor: t.tag })}`}
              className={styles.cloudTag}
              data-size={t.size}
              style={{ background: flavorColor(t.tag) }}
            >
              {t.label} <span className={styles.cloudCount}>{t.count}잔</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className={styles.empty}>자주 고른 향미일수록 크게 보여요. 누르면 그 기록을 모아 봐요.</p>
    </section>
  )
}

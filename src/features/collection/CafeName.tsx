import { jaLang } from '../../lib/places'
import { wishArea } from '../wishlist/regions'
import type { CollectionCafe } from './api'
import styles from './Collection.module.css'

/** 매장 이름(별칭)과 "서울 성동구 성수동 · 다녀온 곳" */
export function CafeName({ cafe }: { cafe: CollectionCafe }) {
  const state = cafe.visited ? '다녀온 곳' : cafe.wish ? '가 보고 싶은 곳' : null
  return (
    <span className={styles.text}>
      <span className={styles.name}>
        <span lang={jaLang(cafe.name)}>{cafe.name}</span>
        {cafe.name_alias && ` (${cafe.name_alias})`}
      </span>
      <span className={styles.sub}>{[wishArea(cafe), state].filter(Boolean).join(' · ')}</span>
    </span>
  )
}

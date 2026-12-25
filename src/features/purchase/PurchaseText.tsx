import type { ReactNode } from 'react'
import { shortDate } from '../../lib/dates'
import { priceText, type Purchase } from './api'
import styles from './Purchase.module.css'

/** 구매 기록 한 건의 글자 (매장 상세와 모아 보기가 함께 씀) */
export function PurchaseText({
  purchase: p,
  children,
}: {
  purchase: Purchase
  children?: ReactNode
}) {
  const price = priceText(p)
  return (
    <div className={styles.text}>
      <p className={styles.name}>{p.name}</p>
      {price && <p>{price}</p>}
      <p className={styles.sub}>
        {shortDate(p.purchased_on)} 구매
        {p.roasted_on && ` · ${shortDate(p.roasted_on)} 로스팅`}
      </p>
      {p.memo && <p className={styles.memo}>{p.memo}</p>}
      {children}
    </div>
  )
}

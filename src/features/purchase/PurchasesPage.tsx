import { Link } from 'react-router'
import ui from '../../components/ui.module.css'
import { jaLang } from '../../lib/places'
import taste from '../taste/TastePage.module.css'
import { purchaseTotals, usePurchases } from './api'
import styles from './Purchase.module.css'
import { PurchaseText } from './PurchaseText'

/** 산 원두 모아 보기 (/purchases, PRD R-08). 적기와 고치기는 매장 상세에서 합니다 */
export function PurchasesPage() {
  const purchases = usePurchases()
  if (purchases.isPending) return <p role="status">구매 기록을 불러오는 중…</p>
  if (purchases.isError)
    return (
      <p className={ui.alert} role="alert">
        구매 기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  const list = purchases.data
  return (
    <div className={taste.page}>
      <Link to="/taste" className={taste.back}>
        ← 내 취향
      </Link>
      <header>
        <p className={taste.kicker}>COFFEE BEANS</p>
        <h1 className={taste.title}>산 원두</h1>
      </header>
      {list.length === 0 ? (
        <p>
          아직 산 원두가 없어요. <Link to="/records">전체 기록</Link>에서 한 잔을 열고 매장 이름을
          누른 뒤 <b>산 원두 적기</b>를 누르면 여기에 모여요.
        </p>
      ) : (
        <>
          <dl className={taste.stats}>
            <div>
              <dt>산 원두</dt>
              <dd>{list.length}번</dd>
            </div>
            {purchaseTotals(list).map(({ code, text }) => (
              <div key={code}>
                <dt>원두 지출 ({code === 'JPY' ? '엔' : '원'})</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <ul className={styles.list}>
            {list.map((p) => (
              <li key={p.id} className={styles.item}>
                <PurchaseText purchase={p}>
                  <Link to={`/cafes/${p.cafe.id}`} className={styles.cafeLink}>
                    <span lang={jaLang(p.cafe.name)}>{p.cafe.name}</span>
                    {p.cafe.name_alias && <span>({p.cafe.name_alias})</span>}
                  </Link>
                </PurchaseText>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

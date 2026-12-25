import { useId, useState } from 'react'
import { Dialog } from '../../components/Dialog/Dialog'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { shortDate } from '../../lib/dates'
import styles from '../record/CafePicker.module.css'
import type { Bean } from '../record/types'
import { beanLabel, searchBeans, type BeanUse } from './beans'

/** 마셨던 원두에서 고르기 (PRD R-07, 구현 계획 6-2) */
export function BeanPicker({
  beans,
  onPick,
  onClose,
}: {
  beans: BeanUse[]
  onPick: (bean: Bean) => void
  onClose: () => void
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const found = searchBeans(beans, query)
  return (
    <Dialog labelledBy={id} onClose={onClose}>
      <div className={styles.wrap}>
        <header className={styles.header}>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="원두 고르기 닫기"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
          <h2 id={id} className={styles.title}>
            마셨던 원두에서 고르기
          </h2>
        </header>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-q`}>
            원두·로스터리·산지·매장 이름
          </label>
          <input
            id={`${id}-q`}
            className={ui.input}
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {found.length === 0 && <p role="status">‘{query.trim()}’에 맞는 원두가 없어요.</p>}
        <ul className={styles.list} aria-label="마셨던 원두">
          {found.map(({ bean, records }) => (
            <li key={bean.id}>
              <button type="button" className={styles.item} onClick={() => onPick(bean)}>
                <span className={styles.itemName}>{beanLabel(bean)}</span>
                <span className={styles.itemSub}>
                  {[
                    bean.roaster,
                    `${records.length}잔`,
                    `최근 ${shortDate(records[0].visitedAt)} ${records[0].cafe.name}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  )
}

import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import taste from '../taste/TastePage.module.css'
import { collectionsKey, createCollection, useCollections } from './api'
import styles from './Collection.module.css'
import { NameDialog } from './NameDialog'

/** 지역 컬렉션 목록 (/collections, PRD M-10, 구현 계획 9-6) */
export function CollectionsPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const query = useCollections()
  const [creating, setCreating] = useState(false)

  if (query.isPending) return <p role="status">컬렉션을 불러오는 중…</p>
  if (query.isError && !query.data)
    return (
      <p className={ui.alert} role="alert">
        컬렉션을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  const { collections } = query.data
  return (
    <div className={taste.page}>
      <header className={styles.header}>
        <div>
          <p className={taste.kicker}>COLLECTIONS</p>
          <h1 className={taste.title}>지역 컬렉션</h1>
        </div>
        <button type="button" className={ui.btnPrimary} onClick={() => setCreating(true)}>
          <Icon name="plus" size={18} strokeWidth={2.2} />
          컬렉션 만들기
        </button>
      </header>
      {collections.length === 0 ? (
        <p className={ui.notice}>
          아직 컬렉션이 없어요. ‘교토 카페 투어’, ‘성수동’처럼 이름을 붙이고, 다녀온 매장과 가 보고
          싶은 매장을 함께 모아 보세요.
        </p>
      ) : (
        <ul className={styles.list}>
          {collections.map((c) => (
            <li key={c.id}>
              <Link to={`/collections/${c.id}`} className={styles.item}>
                <span className={styles.name}>{c.name}</span>
                <span className={styles.sub}>
                  매장 {c.cafes.length}곳 · 다녀온 곳 {c.cafes.filter((x) => x.visited).length}곳
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {creating && (
        <NameDialog
          title="컬렉션 만들기"
          submitLabel="만들기"
          onClose={() => setCreating(false)}
          onSave={async (name) => {
            const id = await createCollection(name)
            await qc.invalidateQueries({ queryKey: collectionsKey })
            await navigate(`/collections/${id}`)
          }}
        />
      )}
    </div>
  )
}

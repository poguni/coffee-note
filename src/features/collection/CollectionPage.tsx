import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ConfirmDialog } from '../../components/Dialog/ConfirmDialog'
import ui from '../../components/ui.module.css'
import taste from '../taste/TastePage.module.css'
import {
  collectionsKey,
  deleteCollection,
  renameCollection,
  type CollectionsData,
  useCollections,
} from './api'
import { CafeName } from './CafeName'
import { CafesDialog } from './CafesDialog'
import styles from './Collection.module.css'
import { NameDialog } from './NameDialog'

/** 컬렉션 하나 (/collections/:id): 담긴 매장, 매장 고르기, 이름 고치기, 지우기 */
export function CollectionPage() {
  const { id } = useParams()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const query = useCollections()
  const [open, setOpen] = useState<'cafes' | 'name' | 'delete' | null>(null)
  const [message, setMessage] = useState('')

  const collection = query.data?.collections.find((c) => c.id === id)
  // 방금 만든 컬렉션이 아직 목록에 없으면 다시 불러올 때까지 기다립니다
  if (query.isPending || (!collection && query.isFetching))
    return <p role="status">컬렉션을 불러오는 중…</p>
  if (query.isError && !collection)
    return (
      <p className={ui.alert} role="alert">
        컬렉션을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  const back = (
    <Link to="/collections" className={taste.back}>
      ← 지역 컬렉션
    </Link>
  )
  if (!collection)
    return (
      <div className={taste.page}>
        {back}
        <h1 className={taste.title}>컬렉션을 찾지 못했어요</h1>
      </div>
    )

  const show = (next: typeof open) => {
    setMessage('')
    setOpen(next)
  }
  const done = async (text: string) => {
    await qc.invalidateQueries({ queryKey: collectionsKey })
    setMessage(text)
    setOpen(null)
  }
  return (
    <div className={taste.page}>
      {back}
      <header className={styles.header}>
        <div className={styles.titleBox}>
          <p className={taste.kicker}>COLLECTION</p>
          <h1 className={taste.title}>{collection.name}</h1>
        </div>
        <div className={styles.actions}>
          <button type="button" className={ui.btnPrimary} onClick={() => show('cafes')}>
            매장 고르기
          </button>
          <button type="button" className={ui.btnSecondary} onClick={() => show('name')}>
            이름 고치기
          </button>
          <button type="button" className={ui.btnSecondary} onClick={() => show('delete')}>
            지우기
          </button>
        </div>
      </header>
      <p role="status" className={styles.message}>
        {message}
      </p>
      {collection.cafes.length === 0 ? (
        <p className={ui.notice}>
          아직 담은 매장이 없어요. <b>매장 고르기</b>를 눌러 다녀온 매장과 가 보고 싶은 매장을 담아
          보세요.
        </p>
      ) : (
        <ul className={styles.list} aria-label="담긴 매장">
          {collection.cafes.map((c) => (
            <li key={c.id}>
              <Link to={`/cafes/${c.id}`} className={styles.item}>
                <CafeName cafe={c} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {open === 'cafes' && (
        <CafesDialog
          collectionId={collection.id}
          members={collection.cafes.map((c) => c.id)}
          cafes={query.data?.cafes ?? []}
          onSaved={() => done('담은 매장을 저장했어요.')}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'name' && (
        <NameDialog
          title="컬렉션 이름 고치기"
          initial={collection.name}
          submitLabel="이름 저장"
          onClose={() => setOpen(null)}
          onSave={async (name) => {
            await renameCollection(collection.id, name)
            await done('컬렉션 이름을 고쳤어요.')
          }}
        />
      )}
      {open === 'delete' && (
        <ConfirmDialog
          title="컬렉션을 지울까요?"
          message={`‘${collection.name}’ 컬렉션을 지웁니다. 담긴 매장과 기록은 그대로 남아요.`}
          confirmLabel="지우기"
          onClose={() => setOpen(null)}
          onConfirm={async () => {
            await deleteCollection(collection.id)
            await navigate('/collections', { replace: true })
            // 다시 불러오기 전에도 목록에 남아 보이지 않게 먼저 뺍니다
            qc.setQueryData<CollectionsData>(
              collectionsKey,
              (prev) =>
                prev && {
                  ...prev,
                  collections: prev.collections.filter((c) => c.id !== collection.id),
                },
            )
            void qc.invalidateQueries({ queryKey: collectionsKey })
          }}
        />
      )}
    </div>
  )
}

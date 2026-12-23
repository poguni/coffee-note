import type { ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useAllRecords } from '../record/api'
import { myNote } from './termTrends'

/** 용어 상세·도움말의 "내 기록에서는" (H-08). 관련 기록이 없거나 불러오지 못하면 그리지 않습니다 */
export function MyNote({
  termId,
  children,
}: {
  termId: string
  /** 화면마다 다른 제목과 틀 */
  children: (text: string) => ReactNode
}) {
  const { user } = useAuth()
  return user ? <Loaded termId={termId}>{children}</Loaded> : null
}

function Loaded({ termId, children }: { termId: string; children: (text: string) => ReactNode }) {
  const { data } = useAllRecords()
  const text = data ? myNote(termId, data) : null
  return text ? <>{children(text)}</> : null
}

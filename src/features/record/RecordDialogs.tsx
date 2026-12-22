import { useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Dialog } from '../../components/Dialog/Dialog'
import ui from '../../components/ui.module.css'
import { useAuth } from '../auth/AuthContext'
import { createRecord, recordKeys, updateRecord, useCafe, useDrink } from './api'
import { RecordForm } from './RecordForm'
import type { DrinkRecord } from './types'

/** 새 기록 (/new): 모바일 전체 화면, 데스크톱 모달 (구현 계획 3장 12) */
export function NewRecordDialog() {
  const titleId = useId()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const close = () => navigate('/', { replace: true })
  // 가 보고 싶은 카페·지도의 "기록 남기기": /new?cafe=매장id 로 그 매장을 골라 둔 채 엽니다
  const cafeId = useSearchParams()[0].get('cafe')
  const startCafe = useCafe(cafeId)

  return (
    // 저장하는 동안에는 닫지 않습니다 (저장 결과를 꼭 보여 주기 위해)
    <Dialog labelledBy={titleId} onClose={() => !saving && close()}>
      {cafeId && startCafe.isPending ? (
        <p id={titleId} role="status" style={{ padding: 24 }}>
          매장을 불러오는 중…
        </p>
      ) : (
        <RecordForm
          titleId={titleId}
          initialCafe={startCafe.data ?? undefined}
          onClose={close}
          onSavingChange={setSaving}
          onSubmit={async (input, onPhotoSaved, mode) => {
            const saved = await createRecord(user!.id, input, onPhotoSaved)
            await qc.invalidateQueries({ queryKey: recordKeys.all })
            void qc.invalidateQueries({ queryKey: recordKeys.cafes })
            // "자세히 쓰기": 저장한 방문의 자세한 기록으로 이어 갑니다 (R-02)
            if (mode === 'detail')
              navigate(`/visits/${saved.visitId}/edit?drink=${saved.drinkId}`, { replace: true })
            // 홈으로 돌아가며 저장 완료 효과를 보여 줍니다 (구현 계획 5-2)
            else navigate('/', { replace: true, state: { saved: '기록을 저장했어요' } })
          }}
        />
      )}
    </Dialog>
  )
}

/** 기록 고치기 (/drinks/:id/edit) */
export function EditRecordDialog() {
  const titleId = useId()
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: record, isPending } = useDrink(id)
  const [saving, setSaving] = useState(false)
  const close = () => navigate(`/drinks/${id}`, { replace: true })

  return (
    <Dialog labelledBy={titleId} onClose={() => !saving && close()}>
      {isPending ? (
        <p id={titleId} role="status" style={{ padding: 24 }}>
          기록을 불러오는 중…
        </p>
      ) : !record ? (
        <div style={{ padding: 24 }}>
          <h1 id={titleId}>기록을 찾지 못했어요</h1>
          <button type="button" className={ui.btnSecondary} onClick={() => navigate('/')}>
            홈으로
          </button>
        </div>
      ) : (
        <EditForm
          record={record}
          titleId={titleId}
          onClose={close}
          onSaved={() =>
            navigate(`/drinks/${id}`, { replace: true, state: { saved: '고친 내용을 저장했어요' } })
          }
          onSavingChange={setSaving}
        />
      )}
    </Dialog>
  )
}

/**
 * 고치는 동안에는 처음 불러온 기록을 기준으로 삼습니다. 뒤에서 다시 불러와도 바뀌지 않아,
 * 그 사이 다른 기기에서 더한 사진을 '뺀 사진'으로 잘못 지우지 않습니다.
 */
function EditForm({
  record: loaded,
  titleId,
  onClose,
  onSaved,
  onSavingChange,
}: {
  record: DrinkRecord
  titleId: string
  onClose: () => void
  /** 저장한 뒤 (저장 완료 효과와 함께 상세로) */
  onSaved: () => void
  onSavingChange: (saving: boolean) => void
}) {
  const [original] = useState(loaded)
  const qc = useQueryClient()
  const { user } = useAuth()
  return (
    <RecordForm
      titleId={titleId}
      record={original}
      onClose={onClose}
      onSavingChange={onSavingChange}
      onSubmit={async (input, onPhotoSaved) => {
        try {
          await updateRecord(user!.id, original, input, onPhotoSaved)
        } finally {
          // 일부만 저장됐어도 뒤 화면(상세)이 실제 상태를 보여 주도록 새로 불러옵니다
          await qc.invalidateQueries({ queryKey: recordKeys.all })
          void qc.invalidateQueries({ queryKey: recordKeys.cafes })
        }
        onSaved()
      }}
    />
  )
}

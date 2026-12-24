import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Outlet, useNavigate, useParams } from 'react-router'
import { ConfirmDialog } from '../../components/Dialog/ConfirmDialog'
import { Icon } from '../../components/icons/Icon'
import { ScoreBadge } from '../../components/ScoreBadge/ScoreBadge'
import ui from '../../components/ui.module.css'
import { PHOTO_KIND_LABEL, servedLabel } from '../../content/drinks'
import { longDate, shortDate } from '../../lib/dates'
import { cafeAddress, jaLang, mapAppLink } from '../../lib/places'
import { recordNo } from '../../lib/recordNo'
import { useTheme } from '../../theme/ThemeContext'
import {
  deleteRecord,
  recordKeys,
  useDrink,
  useGooglePlaceAddress,
  useSignedUrls,
} from '../record/api'
import type { DrinkRecord } from '../record/types'
import { ShareCardDialog } from '../share/ShareCardDialog'
import { DrinkDetailSections } from './DrinkDetailSections'
import styles from './DrinkPage.module.css'

/** 머리 문구 (시안 A·B·C 한 잔 상세) */
function Eyebrow({ record }: { record: DrinkRecord }) {
  const { theme } = useTheme()
  const place = [record.cafe.city, record.cafe.district].filter(Boolean).join(' ')
  if (theme === 'lab')
    return (
      <p className={styles.eyebrow}>
        SAMPLE {recordNo(record.cafe.country, record.seq)} · {shortDate(record.visitedAt)}
      </p>
    )
  if (theme === 'kissaten')
    return (
      <p className={styles.eyebrow}>
        스탬프 No.{String(record.seq).padStart(2, '0')} · {longDate(record.visitedAt)}
        {place && ` · ${place}`}
      </p>
    )
  return <p className={styles.eyebrow}>한 잔 상세 · {longDate(record.visitedAt)}</p>
}

/** 한 잔 상세 (/drinks/:id, 구현 계획 1-8). 고치기는 이 화면 위의 대화상자(/drinks/:id/edit)로 엽니다 */
export function DrinkPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: record, isPending, isError } = useDrink(id)
  const urls = useSignedUrls(record?.photos.map((p) => p.storage_path) ?? [])
  const googleAddress = useGooglePlaceAddress(
    record?.cafe ?? { provider: 'none', provider_place_id: null },
  )
  const [confirming, setConfirming] = useState(false)
  const [sharing, setSharing] = useState(false)

  if (isPending) return <p role="status">기록을 불러오는 중…</p>
  if (isError)
    return (
      <p className={ui.alert} role="alert">
        기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  if (!record)
    return (
      <section className={ui.panel}>
        <h1>기록을 찾지 못했어요</h1>
        <p>지워졌거나 주소가 바뀌었을 수 있어요.</p>
        <Link to="/" className={ui.btnSecondary}>
          홈으로
        </Link>
      </section>
    )

  const served = servedLabel(record.drinkType, record.brewMethod)
  const sub = [served, record.temperature?.toUpperCase()].filter(Boolean).join(' · ')
  // 도로명 주소 + 건물 이름 (층·호수는 카카오 API가 주지 않음). 구글 매장은 볼 때 조회한 주소
  const address = cafeAddress(record.cafe) ?? googleAddress.data ?? null
  const isGoogle = record.cafe.provider === 'google'
  const mapLink = mapAppLink(record.cafe)

  return (
    <>
      <Link to="/" className={styles.back}>
        ← 홈
      </Link>
      <article className={styles.detail} aria-labelledby="drink-title">
        <div className={styles.head}>
          <Eyebrow record={record} />
          {!record.isDetailed && <span className={styles.quick}>빠른 기록만 있어요</span>}
        </div>
        <h1 id="drink-title" className={styles.title}>
          {record.name}
          {sub && <span className={styles.titleSub}>{sub}</span>}
        </h1>

        {record.photos.length > 0 && (
          <ul className={styles.photos} data-count={record.photos.length}>
            {record.photos.map((p, i) => (
              <li key={p.id} className={styles.photo} data-cover={i === 0 || undefined}>
                {urls.data?.[p.storage_path] ? (
                  <img
                    src={urls.data[p.storage_path]}
                    alt={`${PHOTO_KIND_LABEL[p.kind]} 사진`}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className={styles.photoLoading}>{PHOTO_KIND_LABEL[p.kind]}</span>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className={styles.columns}>
          <dl className={styles.info}>
            <dt>매장</dt>
            <dd>
              <Link to={`/cafes/${record.cafe.id}`} lang={jaLang(record.cafe.name)}>
                {record.cafe.name}
              </Link>
              {record.cafe.name_alias && (
                <span className={styles.alias}> ({record.cafe.name_alias})</span>
              )}
              {record.cafe.lat === null && (
                <span className={styles.alias}>
                  {' '}
                  · 구글 지도에서 사라진 장소라 지도에 표시하지 않아요
                </span>
              )}
            </dd>
            {address && (
              <>
                <dt>주소</dt>
                <dd>
                  <span lang={isGoogle ? 'ja' : undefined}>{address}</span>
                  {isGoogle && (
                    <span className={styles.attribution} translate="no">
                      Google Maps
                    </span>
                  )}
                </dd>
              </>
            )}
            <dt>방문일</dt>
            <dd>{longDate(record.visitedAt)}</dd>
            <dt>기록 번호</dt>
            <dd className={styles.mono}>{recordNo(record.cafe.country, record.seq)}</dd>
          </dl>

          <div className={styles.scoreBox}>
            <ScoreBadge
              stars={record.stars}
              date={shortDate(record.visitedAt)}
              country={record.cafe.country}
            />
            {record.note && <p className={styles.note}>{record.note}</p>}
          </div>
        </div>

        <DrinkDetailSections record={record} />

        <div className={styles.actions}>
          <a
            className={ui.btnSecondary}
            href={mapLink.href}
            target="_blank"
            rel="noreferrer noopener"
          >
            <Icon name="pin" size={18} />
            {mapLink.label}
          </a>
          <Link
            to={`/visits/${record.visitId}/edit?drink=${record.id}`}
            className={record.isDetailed ? ui.btnSecondary : ui.btnPrimary}
          >
            {record.isDetailed ? '자세한 기록 고치기' : '자세히 쓰기'}
          </Link>
          <Link to="edit" className={ui.btnSecondary}>
            고치기
          </Link>
          <button type="button" className={ui.btnSecondary} onClick={() => setSharing(true)}>
            공유 카드
          </button>
          <button type="button" className={ui.btnSecondary} onClick={() => setConfirming(true)}>
            지우기
          </button>
        </div>
      </article>

      {sharing && (
        <ShareCardDialog content={{ kind: 'drink', record }} onClose={() => setSharing(false)} />
      )}
      {confirming && (
        <ConfirmDialog
          title="이 기록을 지울까요?"
          message={`${record.cafe.name}에서 마신 ‘${record.name}’ 기록과 사진을 지워요. 되돌릴 수 없어요. 매장 정보는 남아요.`}
          confirmLabel="지우기"
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            await deleteRecord(record)
            qc.removeQueries({ queryKey: recordKeys.drink(record.id) })
            await qc.invalidateQueries({ queryKey: recordKeys.all })
            navigate('/', { replace: true })
          }}
        />
      )}
      <Outlet />
    </>
  )
}

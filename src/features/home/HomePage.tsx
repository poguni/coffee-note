import { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { RecordCard } from '../../components/RecordCard/RecordCard'
import { HeroIllustration } from '../../components/Illustration/HeroIllustration'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { ScoreBadge } from '../../components/ScoreBadge/ScoreBadge'
import { servedLabel } from '../../content/drinks'
import { longDate } from '../../lib/dates'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { DrinkDetailSections } from '../drink/DrinkDetailSections'
import { guideSeen } from '../guide/guideSeen'
import { TastingGuide } from '../guide/TastingGuide'
import { HomeMapPanel } from '../map/HomeMapPanel'
import { useCoverUrls, useDrink, useRecentRecords } from '../record/api'
import type { DrinkRecord } from '../record/types'
import styles from './HomePage.module.css'
import { SummaryCells } from './SummaryCells'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** 인사 영역 (시안 A·B·C 데스크톱 홈 상단). 문구는 테마마다 다르고 구조는 같습니다. */
function Hero() {
  const { theme } = useTheme()
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const d = now.getDate()
  const pad = (n: number) => String(n).padStart(2, '0')

  if (theme === 'kissaten') {
    return (
      <section className={`${styles.hero} ${styles.passport}`}>
        <div className={styles.cover}>
          <span className={styles.coverJa} lang="ja">
            珈琲旅券
          </span>
          <HeroIllustration />
          <span className={styles.coverTitle}>COFFEE NOTE</span>
        </div>
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>
            {y}. {m}. {d} · 오늘 밤의 한 잔
          </p>
          <h1 className={styles.title}>
            서울에서 교토까지,
            <br />한 잔마다 스탬프 하나
          </h1>
          <div className={styles.actions}>
            <Link to="/new" className={ui.btnPrimary}>
              + 스탬프 찍기 (빠른 기록)
            </Link>
          </div>
          <p className={styles.mrz} aria-hidden="true">
            P&lt;KOR&lt;JPN&lt;&lt;COFFEE&lt;NOTE&lt;&lt;&lt;STAMPS&lt;&lt;&lt;&lt;
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className={styles.hero}>
      <div className={styles.heroText}>
        {theme === 'lab' ? (
          <p className={styles.eyebrow}>
            EXP. LOG · {y}-{pad(m)}-{pad(d)}
          </p>
        ) : (
          <p className={styles.eyebrow}>
            {m}월 {d}일 {WEEKDAYS[now.getDay()]}요일
          </p>
        )}
        <h1 className={styles.title}>
          오늘의 한 잔을
          <br />
          {theme === 'lab' ? '실험처럼 기록해요' : '원두 라벨처럼 남겨요'}
        </h1>
        {theme === 'lab' && (
          <p className={styles.lead}>맛은 측정하고, 취향은 데이터로 발견하는 커피 연구 노트</p>
        )}
        <div className={styles.actions}>
          <Link to="/new" className={ui.btnPrimary}>
            <Icon name="plus" size={18} strokeWidth={2.2} />
            빠른 기록 (30초)
          </Link>
        </div>
      </div>
      <div className={styles.art}>
        <HeroIllustration />
      </div>
    </section>
  )
}

const RECENT_TITLE: Record<Theme, string> = {
  roastery: '최근 기록',
  lab: '최근 샘플',
  kissaten: '최근 승차권',
}

/** 최근 기록 카드 목록 (구현 계획 1-7) */
function RecentRecords() {
  const { theme } = useTheme()
  const { data, isPending, isError } = useRecentRecords()
  // 데스크톱에서는 카드·지도 핀을 누르면 아래 한 잔 상세 패널이 바뀝니다 (PRD L-06, DESIGN.md 5.3)
  const desktop = useMediaQuery('(min-width: 1024px)')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  /** 지도 핀으로 고른 매장 (그 한 잔을 불러오는 동안에도 지도가 다른 매장으로 가지 않게) */
  const [pinCafeId, setPinCafeId] = useState<string | null>(null)
  // 지도 핀으로 고른 한 잔이 최근 기록에 없으면 따로 불러옵니다
  const inList = data?.find((r) => r.id === selectedId)
  const fetched = useDrink(desktop && selectedId && data && !inList ? selectedId : undefined)
  const photos = useCoverUrls(data ?? [])
  if (isPending) return <p role="status">기록을 불러오는 중…</p>
  if (isError)
    return (
      <p className={ui.alert} role="alert">
        기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
      </p>
    )
  if (data.length === 0) return <EmptyState />
  const selected = inList ?? fetched.data ?? data[0]
  const loadingPick = Boolean(selectedId && !inList && !fetched.data && !fetched.isError)
  const list = (
    <section className={styles.recent} aria-labelledby="recent-title">
      <div className={styles.recentHead}>
        <h2 id="recent-title" className={styles.recentTitle}>
          {RECENT_TITLE[theme]}
        </h2>
        <Link to="/records">전체 보기</Link>
      </div>
      <ul className={styles.cards}>
        {data.map((r) => (
          <li key={r.id}>
            {desktop ? (
              <RecordCard
                record={r}
                photoUrl={r.cover ? photos[r.cover.thumb_path] : undefined}
                selected={r.id === selected.id}
                onSelect={() => setSelectedId(r.id)}
              />
            ) : (
              <RecordCard record={r} photoUrl={r.cover ? photos[r.cover.thumb_path] : undefined} />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
  if (!desktop) return list
  return (
    <>
      <SummaryCells />
      {/* 데스크톱: 지도(flex 2 1 560px) + 최근 기록(flex 1 1 320px) (구현 계획 3-7) */}
      <div className={styles.mapRow}>
        <HomeMapPanel
          selectedCafeId={loadingPick ? pinCafeId : selected.cafe.id}
          onPickDrink={(drinkId, cafeId) => {
            setSelectedId(drinkId)
            setPinCafeId(cafeId)
          }}
        />
        {list}
      </div>
      <DetailPanel record={selected} />
    </>
  )
}

/** 홈: 인사 영역과 최근 기록(데스크톱은 지도 패널과 함께). 요약 4칸은 M4에서 더합니다. 빠른 기록(/new)은 이 화면 위에 열립니다 */
export function HomePage() {
  return (
    <>
      <Hero />
      <RecentRecords />
      <Outlet />
    </>
  )
}

/** 데스크톱 홈 아래쪽 한 잔 상세 패널 (L-06). 고친 기록을 바로 보도록 카드 목록과 같은 데이터를 씁니다 */
function DetailPanel({ record }: { record: DrinkRecord }) {
  const served = servedLabel(record.drinkType, record.brewMethod)
  return (
    <section className={`${ui.panel} ${styles.panel}`} aria-labelledby="panel-title">
      {/* 카드를 바꿀 때 패널 전체가 아니라 짧은 요약만 읽어 줍니다 */}
      <p className="sr-only" aria-live="polite">
        {record.cafe.name} · {record.name} 상세
      </p>
      <div className={styles.panelHead}>
        <div>
          <p className={styles.eyebrow}>
            {record.cafe.name} · {longDate(record.visitedAt)}
          </p>
          <h2 id="panel-title" className={styles.panelTitle}>
            {record.name}
            {served && <span className={styles.panelSub}> · {served}</span>}
          </h2>
          {record.note && <p className={styles.panelNote}>{record.note}</p>}
        </div>
        <ScoreBadge stars={record.stars} country={record.cafe.country} />
      </div>
      <DrinkDetailSections record={record} />
      {!record.isDetailed && (
        <p className={ui.notice}>
          아직 자세한 기록을 마치지 않았어요. 자세히 쓰면 강도·향미·원두 정보가 여기에 보여요.
        </p>
      )}
      <div className={styles.actions}>
        <Link to={`/drinks/${record.id}`} className={ui.btnSecondary}>
          한 잔 상세 열기
        </Link>
        <Link
          to={`/visits/${record.visitId}/edit?drink=${record.id}`}
          className={record.isDetailed ? ui.btnSecondary : ui.btnPrimary}
        >
          {record.isDetailed ? '자세한 기록 고치기' : '자세히 쓰기'}
        </Link>
      </div>
    </section>
  )
}

function EmptyState() {
  // 처음 쓰는 사람(기록이 없고 이 기기에서 본 적 없음)에게 시음 가이드를 한 번 보여 줍니다 (H-05)
  const [guide, setGuide] = useState(() => !guideSeen())
  const { pathname } = useLocation()
  return (
    <>
      {guide && pathname === '/' && <TastingGuide onClose={() => setGuide(false)} />}
      <section className={`${ui.panel} ${styles.empty}`} aria-labelledby="empty-title">
        <h2 id="empty-title" className={styles.emptyTitle}>
          아직 기록한 커피가 없어요
        </h2>
        <p className={styles.emptyText}>
          카페에서 마신 첫 한 잔을 남겨 보세요. 매장과 음료 이름, 점수만 있으면 30초면 끝나요.
        </p>
        <Link to="/new" className={ui.btnSecondary}>
          첫 한 잔 기록하기
        </Link>
      </section>
    </>
  )
}

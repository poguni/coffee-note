import { Link } from 'react-router'
import type { DrinkRecord } from '../../features/record/types'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { ScoreBadge } from '../ScoreBadge/ScoreBadge'
import { cardText, radarPoints } from './cardText'
import styles from './RecordCard.module.css'

interface RecordCardProps {
  record: DrinkRecord
  /** 테마 미리보기처럼 화면 테마와 다른 모양을 그릴 때 */
  theme?: Theme
  /** 링크 없이 그림만 (설정의 테마 미리보기) */
  preview?: boolean
  /** 데스크톱 홈: 누르면 아래 상세 패널이 바뀌는 선택 카드 (L-06) */
  onSelect?: () => void
  selected?: boolean
  /** 대표 사진(작은 그림)의 주소. 대표 사진이 있는데 아직 주소가 없으면 빈 자리만 잡아 둡니다 (PRD L-01·P-03) */
  photoUrl?: string
}

/**
 * 기록 카드 (DESIGN.md 6.3): 같은 내용, 테마별 모양
 * - roastery: 원두 라벨 + 국가 색 띠 + 날짜 도장
 * - lab: 시료 카드 + 미니 레이더 + 기록 번호
 * - kissaten: 밝은 종이 기차표 + 노선 표기 + 점선 절취선 + 점수 도장
 * 대표 사진이 있으면 작은 사진을 함께 보여 줍니다 (lab은 사진 위에 미니 레이더를 겹침)
 */
export function RecordCard({
  record,
  theme: forced,
  preview = false,
  onSelect,
  selected = false,
  photoUrl,
}: RecordCardProps) {
  const { theme: current } = useTheme()
  const theme = forced ?? current
  const t = cardText(record)
  const country = record.cafe.country === 'JP' ? 'jp' : 'kr'
  const quick = !record.isDetailed && <span className={styles.quick}>보완 필요</span>
  // 카드 안의 글로 내용을 알 수 있어 사진은 꾸밈 그림(alt="")으로 둡니다
  const photo = record.cover && !preview && (
    <span className={styles.thumb} aria-hidden="true">
      {photoUrl && <img src={photoUrl} alt="" loading="lazy" decoding="async" />}
    </span>
  )

  let body
  if (theme === 'lab') {
    const poly = radarPoints(record.intensity)
    const radar = (
      <svg className={styles.radar} viewBox="0 0 100 100" aria-hidden="true">
        <polygon
          points="50,10 84.6,30 84.6,70 50,90 15.4,70 15.4,30"
          className={styles.radarFrame}
        />
        <polygon
          points="50,30 67.3,40 67.3,60 50,70 32.7,60 32.7,40"
          className={styles.radarFrame}
        />
        {poly && <polygon points={poly} className={styles.radarShape} />}
      </svg>
    )
    body = (
      <>
        {photo ? (
          <span className={styles.visual}>
            {photo}
            {poly && radar}
          </span>
        ) : (
          radar
        )}
        <span className={styles.main}>
          <span className={styles.meta}>
            {t.code} · {t.date}
          </span>
          <span className={styles.titleRow}>
            <span className={styles.cafe}>{t.cafeName}</span>
            {quick}
          </span>
          <span className={styles.drink}>{t.drink}</span>
          <span className={styles.address}>{t.place}</span>
        </span>
        <ScoreBadge stars={record.stars} size="sm" theme={theme} />
      </>
    )
  } else if (theme === 'kissaten') {
    body = (
      <>
        {photo}
        <span className={styles.main}>
          <span className={styles.route}>{t.route}</span>
          <span className={styles.titleRow}>
            <span className={styles.cafe}>{t.cafeName}</span>
            {quick}
          </span>
          <span className={styles.drink}>{t.drink}</span>
          <span className={styles.address}>{t.place}</span>
        </span>
        <span className={styles.perforation} aria-hidden="true" />
        <span className={styles.stub}>
          <ScoreBadge
            stars={record.stars}
            size="sm"
            date={t.date}
            country={record.cafe.country}
            theme={theme}
          />
        </span>
        <span className={styles.notchTop} aria-hidden="true" />
        <span className={styles.notchBottom} aria-hidden="true" />
      </>
    )
  } else {
    body = (
      <>
        <span className={styles.band} aria-hidden="true" />
        {photo}
        <span className={styles.main}>
          <span className={styles.metaRow}>
            <span>{t.place}</span>
            <span className={styles.dateStamp}>{t.date}</span>
          </span>
          <span className={styles.titleRow}>
            <span className={styles.cafe}>{t.cafeName}</span>
            {quick}
          </span>
          <span className={styles.drink}>{t.drink}</span>
          <span className={styles.bottomRow}>
            <span className={styles.tags}>
              {t.tags.map((tag) => (
                <span key={tag} className={styles.tag}>
                  {tag}
                </span>
              ))}
            </span>
            <ScoreBadge stars={record.stars} size="sm" theme={theme} />
          </span>
        </span>
      </>
    )
  }

  const props = {
    className: styles.card,
    'data-variant': theme,
    'data-country': country,
  }
  if (preview) {
    return (
      <span {...props} aria-hidden="true">
        {body}
      </span>
    )
  }
  if (onSelect) {
    return (
      <button {...props} type="button" aria-pressed={selected} onClick={onSelect}>
        {body}
      </button>
    )
  }
  return (
    <Link {...props} to={`/drinks/${record.id}`}>
      {body}
    </Link>
  )
}

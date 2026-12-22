import { Link } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { ScoreBadge } from '../../components/ScoreBadge/ScoreBadge'
import { shortDate } from '../../lib/dates'
import { jaLang, mapAppLink } from '../../lib/places'
import { useTheme } from '../../theme/ThemeContext'
import { useSignedUrls } from '../record/api'
import { pinCode, placeArea, type MapPlace } from './places'
import styles from './PlaceCard.module.css'

/**
 * 고른 매장 카드 (DESIGN.md 6.6, PRD M-05): 대표 사진·이름·지명·방문 수·최근 방문일·최근 한 잔·평균 점수,
 * 나라에 맞는 지도 앱 열기 버튼 하나, 기록 보기(가 보고 싶은 곳은 기록 남기기).
 */
export function PlaceCard({ place }: { place: MapPlace }) {
  const { theme } = useTheme()
  const { cafe, latest, avgStars, coverThumb } = place
  const open = mapAppLink(cafe)
  const urls = useSignedUrls(coverThumb ? [coverThumb] : [])
  const photoUrl = coverThumb ? urls.data?.[coverThumb] : undefined
  const meta = [
    theme === 'lab' ? pinCode(place) : null,
    placeArea(cafe) || null,
    place.wish ? '가 보고 싶은 곳' : `방문 ${place.visitCount}회`,
    place.lastVisitedAt ? `최근 방문 ${shortDate(place.lastVisitedAt)}` : null,
  ]
    .filter((item): item is string => Boolean(item))
    // 한 항목(최근 방문 2026.12.14)은 줄을 바꾸지 않고, 항목 사이에서만 줄을 바꿉니다
    .map((item) => item.replace(/ /g, '\u00a0'))
    .join(' · ')

  return (
    <article
      className={styles.card}
      data-country={cafe.country === 'JP' ? 'jp' : 'kr'}
      aria-labelledby={`place-${cafe.id}`}
    >
      <div className={styles.body}>
        <div className={styles.head}>
          {coverThumb && (
            // 대표 사진: 이름이 바로 옆에 있어 꾸밈 그림으로 둡니다. 불러오는 동안에도 자리를 잡아 둡니다
            <span className={styles.photo}>{photoUrl && <img src={photoUrl} alt="" />}</span>
          )}
          <div className={styles.text}>
            <p className={styles.meta}>{meta}</p>
            <h2 id={`place-${cafe.id}`} className={styles.name} lang={jaLang(cafe.name)}>
              <Link to={`/cafes/${cafe.id}`} className={styles.nameLink}>
                {cafe.name}
              </Link>
            </h2>
            {cafe.name_alias && <p className={styles.alias}>{cafe.name_alias}</p>}
            {latest && <p className={styles.drink}>최근: {latest.name}</p>}
          </div>
          {avgStars !== null && (
            <div className={styles.score}>
              <span className={styles.scoreLabel} aria-hidden="true">
                평균
              </span>
              <ScoreBadge stars={avgStars} country={cafe.country} size="sm" name="평균 점수" />
            </div>
          )}
        </div>
        <div className={styles.actions}>
          <a
            className={`${ui.btnPrimary} ${styles.open}`}
            href={open.href}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="pin" size={16} />
            {open.label}
          </a>
          {latest ? (
            <Link className={ui.btnSecondary} to={`/drinks/${latest.id}`}>
              기록 보기
            </Link>
          ) : (
            <Link className={ui.btnSecondary} to={`/new?cafe=${cafe.id}`}>
              기록 남기기
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

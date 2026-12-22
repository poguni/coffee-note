import { Link } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import ui from '../../components/ui.module.css'
import { ScoreBadge } from '../../components/ScoreBadge/ScoreBadge'
import { jaLang, mapAppLink } from '../../lib/places'
import { useTheme } from '../../theme/ThemeContext'
import { pinCode, placeArea, type MapPlace } from './places'
import styles from './PlaceCard.module.css'

/**
 * 고른 매장 카드 (DESIGN.md 6.6): 이름·지명·방문 수·최근 한 잔과 점수,
 * 나라에 맞는 지도 앱 열기 버튼 하나, 기록 보기(가 보고 싶은 곳은 기록 남기기).
 */
export function PlaceCard({ place }: { place: MapPlace }) {
  const { theme } = useTheme()
  const { cafe, latest } = place
  const open = mapAppLink(cafe)
  const meta = [
    theme === 'lab' ? pinCode(place) : null,
    placeArea(cafe) || null,
    place.wish ? '가 보고 싶은 곳' : `방문 ${place.visitCount}회`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <article
      className={styles.card}
      data-country={cafe.country === 'JP' ? 'jp' : 'kr'}
      aria-labelledby={`place-${cafe.id}`}
    >
      <div className={styles.body}>
        <div className={styles.head}>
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
          {latest && <ScoreBadge stars={latest.stars} country={cafe.country} size="sm" />}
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

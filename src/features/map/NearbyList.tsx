import { Icon } from '../../components/icons/Icon'
import { jaLang } from '../../lib/places'
import { revealBelowMap } from './motion'
import { formatDistance, NEARBY_KM, nearbyPlaces, type LatLng, type NearPlace } from './nearby'
import type { MapPlace } from './places'
import styles from './MapPage.module.css'

/** 목록은 지도 아래에 생기므로, 나타날 때 제목으로 초점을 옮기고 앞의 몇 곳이 보이게 합니다 */
const focusOnce = (el: HTMLElement | null) => {
  if (!el) return
  el.focus({ preventScroll: true })
  revealBelowMap(el)
}

/** 내 주변 기록 목록 (PRD M-09): 가까운 순. 누르면 지도에서 그 매장을 고릅니다 */
export function NearbyList({
  places,
  here,
  selectedId,
  onSelect,
  onClose,
}: {
  places: MapPlace[]
  here: LatLng
  selectedId: string | null
  onSelect: (cafeId: string) => void
  onClose: () => void
}) {
  const { near, nearest } = nearbyPlaces(places, here)
  const item = ({ place, km }: NearPlace) => (
    <li key={place.cafe.id}>
      <button
        type="button"
        className={styles.nearItem}
        aria-pressed={place.cafe.id === selectedId}
        onClick={() => onSelect(place.cafe.id)}
      >
        <span className={styles.nearName} lang={jaLang(place.cafe.name)}>
          {place.cafe.name}
        </span>
        <span className={styles.nearMeta}>
          {place.wish ? '가 보고 싶은 곳' : `방문 ${place.visitCount}회`} · {formatDistance(km)}
        </span>
      </button>
    </li>
  )
  return (
    <section className={styles.near} aria-labelledby="near-title">
      <div className={styles.nearHead}>
        <h2 id="near-title" className={styles.nearTitle} tabIndex={-1} ref={focusOnce}>
          내 주변 {near.length}곳
        </h2>
        <button
          type="button"
          className={styles.nearClose}
          aria-label="내 주변 닫기"
          onClick={onClose}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      {near.length === 0 && (
        <p className={styles.hint}>
          {nearest
            ? `${NEARBY_KM}km 안에는 없어요. 가장 가까운 곳이에요.`
            : '아직 지도에 표시할 매장이 없어요.'}
        </p>
      )}
      <ul className={styles.nearList}>
        {near.length > 0 ? near.map(item) : nearest && item(nearest)}
      </ul>
    </section>
  )
}

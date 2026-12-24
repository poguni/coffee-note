import ui from '../../components/ui.module.css'
import type { LatLng } from './nearby'
import type { MapPlace } from './places'
import styles from './CoffeeMap.module.css'

/** 카카오·구글 지도 보기가 함께 받는 값 */
export interface MapViewProps {
  places: MapPlace[]
  selectedId: string | null
  onSelect: (cafeId: string) => void
  /** 지도 영역의 이름 (화면 낭독) */
  label: string
  /** 모든 핀에 이름표를 붙일지 (전체 탭에서는 고른 핀만) */
  showLabels: boolean
  /** 페이지 안에 끼워 넣은 지도(데스크톱 홈)는 휠을 페이지 스크롤에 양보합니다 */
  embedded?: boolean
  /** 방문 순서대로 매장을 잇는 여정선 (비우면 그리지 않음) */
  journey?: LatLng[]
  /** 현재 위치: 점을 찍고 그곳으로 지도를 옮깁니다 */
  here?: LatLng | null
}

/** 지도 불러오는 중·실패 안내 */
export function MapStatus({ status }: { status: 'loading' | 'ready' | 'failed' }) {
  if (status === 'ready') return null
  return status === 'loading' ? (
    <p className={styles.status} role="status">
      지도를 불러오는 중…
    </p>
  ) : (
    <p className={`${ui.alert} ${styles.status}`} role="alert">
      지도를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 열어 주세요.
    </p>
  )
}

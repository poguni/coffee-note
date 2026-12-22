import { lazy, Suspense } from 'react'
import { useTheme } from '../../theme/ThemeContext'
import type { MapTab } from '../settings/api'
import { KakaoMapView } from './KakaoMapView'
import { MapStatus, type MapViewProps } from './MapStatus'
import { providerFor } from './places'
import styles from './CoffeeMap.module.css'

// 구글 지도 코드(묶음 핀 라이브러리 포함)는 일본·전체 탭을 처음 열 때만 받습니다
const GoogleMapView = lazy(() =>
  import('./GoogleMapView').then((m) => ({ default: m.GoogleMapView })),
)

const LABELS: Record<MapTab, string> = {
  all: '한국과 일본 전체 지도, 구글 지도로 표시',
  kr: '한국 지도, 카카오맵으로 표시',
  jp: '일본 지도, 구글 지도로 표시',
}

/**
 * 한일 지도 (DESIGN.md 6.6): 한국 탭은 카카오맵, 일본·전체 탭은 구글 지도.
 * 지도 타일은 서비스 그대로 두고, 핀과 카드만 테마 부품으로 그립니다.
 */
export function CoffeeMap({
  tab,
  panelId,
  ...props
}: Omit<MapViewProps, 'label' | 'showLabels'> & {
  tab: MapTab
  /** 국가 탭이 바꾸는 지도면 탭 패널 id (매장 상세처럼 탭 없이 쓰면 비움) */
  panelId?: string
}) {
  const { theme } = useTheme()
  const provider = providerFor(tab)
  const view = { ...props, label: LABELS[tab], showLabels: tab !== 'all' }
  return (
    <div
      className={styles.panel}
      {...(panelId && {
        id: panelId,
        role: 'tabpanel',
        'aria-labelledby': `${panelId}-tab-${tab}`,
      })}
    >
      {provider === 'kakao' ? (
        <KakaoMapView key={`kakao-${theme}`} {...view} />
      ) : (
        <Suspense
          fallback={
            <div className={styles.frame}>
              <MapStatus status="loading" />
            </div>
          }
        >
          <GoogleMapView key={`google-${theme}`} {...view} tab={tab as 'jp' | 'all'} />
        </Suspense>
      )}
    </div>
  )
}

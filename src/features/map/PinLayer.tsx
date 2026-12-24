import { createPortal } from 'react-dom'
import { MapPin } from '../../components/MapPin/MapPin'
import { useTheme } from '../../theme/ThemeContext'
import { pinAriaLabel, pinLabel, pinSize, pinTone, type MapPlace } from './places'

/**
 * 지도 서비스가 만든 핀 자리(엘리먼트)마다 React 핀을 그려 넣습니다.
 * 핀 자리는 카카오 커스텀 오버레이·구글 고급 마커의 내용이고, 테마는 React 컨텍스트로 이어집니다.
 */
export function PinLayer({
  places,
  slots,
  selectedId,
  showLabels,
  onSelect,
}: {
  places: MapPlace[]
  slots: Map<string, HTMLElement>
  selectedId: string | null
  showLabels: boolean
  onSelect: (cafeId: string) => void
}) {
  const { theme } = useTheme()
  return places.map((p) => {
    const slot = slots.get(p.cafe.id)
    if (!slot) return null
    const label = pinLabel(p, theme === 'lab')
    return createPortal(
      <MapPin
        label={label}
        short={p.wish ? `W${p.no}` : String(p.no).padStart(2, '0')}
        ariaLabel={pinAriaLabel(p, label)}
        country={p.cafe.country}
        wish={p.wish}
        size={pinSize(p.visitCount)}
        tone={pinTone(p.avgStars)}
        selected={p.cafe.id === selectedId}
        showLabel={showLabels}
        onSelect={() => onSelect(p.cafe.id)}
      />,
      slot,
      p.cafe.id,
    )
  })
}

/** 원두 아이콘 (시안 A): 켜짐은 다크 로스트, 0.5점은 밝은 캐러멜, 꺼짐은 빈 원두 */
export function BeanIcon({ state, size = 22 }: { state: 'full' | 'half' | 'off'; size?: number }) {
  const fill =
    state === 'full'
      ? 'var(--cn-rating-on)'
      : state === 'half'
        ? 'var(--cn-rating-half)'
        : 'var(--cn-surface-2)'
  const crease = state === 'off' ? 'var(--cn-line)' : 'var(--cn-surface)'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <ellipse
        cx="12"
        cy="12"
        rx="7"
        ry="10"
        transform="rotate(35 12 12)"
        fill={fill}
        stroke="var(--cn-ink)"
        strokeWidth="1.5"
      />
      <path d="M8.5 6.5 C13 9.5 10.5 14 15.5 17.5" fill="none" stroke={crease} strokeWidth="1.5" />
    </svg>
  )
}

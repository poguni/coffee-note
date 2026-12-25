import type { SVGProps } from 'react'

/**
 * 선 아이콘 (DESIGN.md 7.2): 24px 격자, 1.8px 선, 둥근 끝, 채움 없음. 경로는 시안에서 옮겼습니다.
 * 장식용이라 항상 aria-hidden이고, 뜻은 옆 글자나 버튼의 aria-label이 전합니다.
 */
const PATHS = {
  home: 'M4 10 12 4l8 6v10H4z',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z M9 4v14 M15 6v14',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M8 9h7 M8 13h5',
  cube: 'M12 3 4 7.5v9L12 21l8-4.5v-9z M12 12 4 7.5 M12 12l8-4.5 M12 12v9',
  wishlist: 'M12 6v12 M6 12h12 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  passport:
    'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M15.5 11a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z M9 17h6',
  search: 'M16 10.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z M15 15l5 5',
  plus: 'M12 5v14 M5 12h14',
  close: 'M6 6l12 12 M18 6 6 18',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  settings:
    'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  logout: 'M10 4H5v16h5 M14 8l4 4-4 4 M18 12H9',
  grip: 'M5 8h14 M5 12h14 M5 16h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  /** 새 기록 버튼: A 드리퍼 */
  dripper: 'M4 7h16l-5 7H9z M9 14v3 M15 14v3 M7 20h10 M12 2v3',
  /** 새 기록 버튼: B 비커 */
  beaker:
    'M9 3h6 M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3 M12 12v5 M9.5 14.5h5',
  /** 새 기록 버튼: C 도장 */
  stamp: 'M9 3h6v6l3 3H6l3-3z M5 15h14v3H5z M7 21h10',
} as const

export type IconName = keyof typeof PATHS

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName
  size?: number
}

export function Icon({ name, size = 22, strokeWidth = 1.8, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}

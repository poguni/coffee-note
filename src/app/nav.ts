import type { IconName } from '../components/icons/Icon'
import type { Theme } from '../theme/themes'

/**
 * 메뉴 (구현 계획 4.3, DESIGN.md 12.1).
 * 화면 구조와 순서는 같고, 보이는 이름만 테마의 세계관에 맞춰 바꿉니다.
 * 화면 낭독기에는 테마와 관계없이 같은 이름(common)도 함께 들리게 합니다.
 */
export interface NavItem {
  key: 'home' | 'map' | 'glossary' | 'taste' | 'wishlist' | 'settings'
  to: string
  /** 테마와 관계없는 공통 이름 */
  common: string
  icon: IconName | Record<Theme, IconName>
  /** 데스크톱 왼쪽 메뉴 이름 */
  desktop: string | Record<Theme, string>
  /** 모바일 하단 메뉴 이름 (하단 메뉴에 없는 항목은 비움) */
  mobile?: string | Record<Theme, string>
}

export const NAV_ITEMS: NavItem[] = [
  {
    key: 'home',
    to: '/',
    common: '홈',
    icon: { roastery: 'home', lab: 'home', kissaten: 'passport' },
    desktop: { roastery: '홈', lab: '홈 · 실험 기록', kissaten: '내 커피 여권' },
    mobile: { roastery: '홈', lab: '기록', kissaten: '여권' },
  },
  {
    key: 'map',
    to: '/map',
    common: '한일 지도',
    icon: 'map',
    desktop: { roastery: '한일 지도', lab: '채집 지도', kissaten: '한일 지도' },
    mobile: '지도',
  },
  {
    key: 'glossary',
    to: '/glossary',
    common: '용어 사전',
    icon: 'book',
    desktop: { roastery: '용어 사전', lab: '용어 사전', kissaten: '용어 회화집' },
    mobile: { roastery: '용어 사전', lab: '용어 사전', kissaten: '회화집' },
  },
  {
    key: 'taste',
    to: '/taste',
    common: '내 취향',
    icon: 'cube',
    desktop: { roastery: '내 취향', lab: '내 취향 분석', kissaten: '내 취향' },
    mobile: { roastery: '내 취향', lab: '분석', kissaten: '취향' },
  },
  {
    key: 'wishlist',
    to: '/wishlist',
    common: '가 보고 싶은 카페',
    icon: { roastery: 'wishlist', lab: 'wishlist', kissaten: 'bookmark' },
    desktop: '가 보고 싶은 카페',
  },
  {
    key: 'settings',
    to: '/settings',
    common: '설정',
    icon: 'settings',
    desktop: '설정',
  },
]

/** 하단 메뉴 가운데 새 기록 버튼의 도구 아이콘 (DESIGN.md 6.8) */
export const NEW_RECORD_ICON: Record<Theme, IconName> = {
  roastery: 'dripper',
  lab: 'beaker',
  kissaten: 'stamp',
}

export function pick<T>(value: T | Record<Theme, T>, theme: Theme): T {
  return typeof value === 'object' && value !== null && theme in value
    ? (value as Record<Theme, T>)[theme]
    : (value as T)
}

/**
 * 화면 낭독기용 이름: 보이는 이름을 앞에 두고(보이는 글자가 이름에 들어가야 함, WCAG 2.5.3),
 * 테마 이름이 공통 이름과 다르면 공통 이름을 덧붙입니다. 예: "여권, 홈"
 */
export function navAriaLabel(visible: string, common: string): string | undefined {
  return visible === common ? undefined : `${visible}, ${common}`
}

/** 모바일 하단 메뉴 4칸 (가운데 새 기록 버튼은 따로) */
export const TAB_ITEMS = NAV_ITEMS.filter((item) => item.mobile !== undefined)

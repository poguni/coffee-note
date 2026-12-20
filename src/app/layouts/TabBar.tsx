import { NavLink } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import { useTheme } from '../../theme/ThemeContext'
import { NEW_RECORD_ICON, TAB_ITEMS, navAriaLabel, pick } from '../nav'
import styles from './TabBar.module.css'

/** 모바일 하단 메뉴 5칸: 홈 · 지도 · ＋(새 기록) · 용어 사전 · 내 취향 (DESIGN.md 6.8) */
export function TabBar() {
  const { theme } = useTheme()
  const [first, second, ...rest] = TAB_ITEMS

  const tab = (item: (typeof TAB_ITEMS)[number]) => {
    const label = pick(item.mobile!, theme)
    return (
      <NavLink
        key={item.key}
        to={item.to}
        end={item.to === '/'}
        className={styles.tab}
        aria-label={navAriaLabel(label, item.common)}
      >
        <Icon name={pick(item.icon, theme)} />
        <span>{label}</span>
      </NavLink>
    )
  }

  return (
    <nav className={styles.bar} aria-label="하단 메뉴">
      {tab(first)}
      {tab(second)}
      <div className={styles.center}>
        <NavLink to="/new" className={styles.newRecord} aria-label="새 기록">
          <Icon name={NEW_RECORD_ICON[theme]} size={32} />
        </NavLink>
      </div>
      {rest.map(tab)}
    </nav>
  )
}

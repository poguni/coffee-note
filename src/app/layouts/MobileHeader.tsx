import { Link } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import { Logo } from '../../components/Logo/Logo'
import { useTheme } from '../../theme/ThemeContext'
import { NAV_ITEMS, pick } from '../nav'
import styles from './MobileHeader.module.css'

/** 모바일 머리글: 로고와, 하단 메뉴에 없는 가 보고 싶은 카페·설정 (PRD 8장) */
export function MobileHeader() {
  const { theme } = useTheme()
  const extras = NAV_ITEMS.filter((item) => item.key === 'wishlist' || item.key === 'settings')
  return (
    <header className={styles.header}>
      <Link to="/" className={styles.brand} aria-label="커피 노트 홈">
        <Logo compact />
      </Link>
      <div className={styles.actions}>
        {extras.map((item) => (
          <Link key={item.key} to={item.to} className={styles.action} aria-label={item.common}>
            <Icon name={pick(item.icon, theme)} />
          </Link>
        ))}
      </div>
    </header>
  )
}

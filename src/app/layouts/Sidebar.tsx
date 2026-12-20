import { Link, NavLink } from 'react-router'
import { Icon } from '../../components/icons/Icon'
import { Logo } from '../../components/Logo/Logo'
import { useSettings } from '../../features/settings/api'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { NAV_ITEMS, navAriaLabel, pick } from '../nav'
import styles from './Sidebar.module.css'

/** 입문 모드 상자 설명 (시안 문구) */
const BEGINNER_ON: Record<Theme, string> = {
  roastery: '평가 항목마다 힌트와 단계 설명을 보여 줘요.',
  lab: '항목마다 측정 방법과 기준표를 보여 줘요.',
  kissaten: '용어마다 뜻, 맛보는 법, 일본어 표현까지 알려 줘요.',
}

/** 데스크톱 왼쪽 메뉴 (태블릿에서는 위로 올라가 가로로 놓임) */
export function Sidebar() {
  const { theme } = useTheme()
  const { data: settings } = useSettings()
  const beginner = settings?.beginnerMode ?? true
  const onText = theme === 'lab' ? 'ON' : '켜짐'
  const offText = theme === 'lab' ? 'OFF' : '꺼짐'

  return (
    <nav className={styles.sidebar} aria-label="주 메뉴">
      <Link to="/" className={styles.brand}>
        <Logo />
      </Link>
      <Link to="/new" className={styles.quick}>
        <Icon name="plus" size={18} strokeWidth={2.2} />
        빠른 기록
      </Link>
      <ul className={styles.list}>
        {NAV_ITEMS.map((item) => {
          const label = pick(item.desktop, theme)
          return (
            <li key={item.key}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={styles.link}
                aria-label={navAriaLabel(label, item.common)}
              >
                <span className={styles.icon}>
                  <Icon name={pick(item.icon, theme)} size={20} />
                </span>
                <span>{label}</span>
              </NavLink>
            </li>
          )
        })}
      </ul>
      <Link to="/settings" className={styles.beginner}>
        <span className={styles.beginnerHead}>
          <span className={styles.beginnerTitle}>입문 모드</span>
          <span className={styles.badge}>{beginner ? onText : offText}</span>
        </span>
        <span className={styles.beginnerText}>
          {beginner ? BEGINNER_ON[theme] : 'ⓘ만 남겨 화면을 간결하게 보여 줘요.'}
        </span>
      </Link>
    </nav>
  )
}

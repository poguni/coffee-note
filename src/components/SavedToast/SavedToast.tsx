import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useTheme } from '../../theme/ThemeContext'
import styles from './SavedToast.module.css'

const SHOW_MS = 2400

/**
 * 저장 완료 효과 (구현 계획 5-2, DESIGN.md 9장): 저장한 뒤 화면을 옮길 때 주소 상태(state.saved)로 알립니다.
 * roastery 라벨이 붙는 듯 기울었다 펴짐 / lab 체크 표시 그리기 / kissaten 도장 찍힘.
 * 움직임 줄이기를 켜면 움직임 없이 바로 보입니다(tokens.base.css).
 */
export function SavedToast() {
  const { theme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const saved = (location.state as { saved?: unknown } | null)?.saved
  const [shown, setShown] = useState<{ text: string; key: string } | null>(null)

  // 알림을 받으면 문구를 옮겨 두고(그리는 중에 바로), 주소 상태는 비웁니다
  // (새로 고치거나 뒤로 왔을 때 다시 뜨지 않게)
  if (typeof saved === 'string' && shown?.key !== location.key)
    setShown({ text: saved, key: location.key })
  useEffect(() => {
    if (typeof saved !== 'string') return
    navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: null,
    })
  }, [saved, location.key, location.pathname, location.search, location.hash, navigate])

  useEffect(() => {
    if (!shown) return
    const t = setTimeout(() => setShown(null), SHOW_MS)
    return () => clearTimeout(t)
  }, [shown])

  return (
    <div className={styles.region} role="status">
      {shown && (
        <p key={shown.key} className={styles.toast}>
          <span className={styles.mark} aria-hidden="true">
            {theme === 'lab' ? (
              <svg width="22" height="22" viewBox="0 0 24 24">
                <path className={styles.check} d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            ) : theme === 'kissaten' ? (
              <span className={styles.stamp}>済</span>
            ) : (
              <span className={styles.label} />
            )}
          </span>
          {shown.text}
        </p>
      )}
    </div>
  )
}

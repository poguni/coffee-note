import { beanState, formatStars, MAX_STARS, scoreWord, type Stars } from '../../lib/score'
import { useTheme } from '../../theme/ThemeContext'
import type { Theme } from '../../theme/themes'
import { BeanIcon } from './BeanIcon'
import styles from './ScoreBadge.module.css'

interface ScoreBadgeProps {
  stars: Stars
  /** 킷사텐 도장 안에 넣을 방문일 (예: 2026.12.14) */
  date?: string
  /** 킷사텐 도장 색: 매장 국가 */
  country?: string
  size?: 'sm' | 'lg'
  /** 테마 미리보기처럼 화면 테마와 다른 모양을 그릴 때 */
  theme?: Theme
  /** 낭독기에 읽을 점수 이름 (지도 카드의 평균 점수 등) */
  name?: string
}

/**
 * 종합 점수 표시 (DESIGN.md 6.2)
 * - roastery: 제목 글꼴의 숫자 + 원두 5개 / lab: 고정폭 "4.5 / 5" / kissaten: 이중 테두리 원형 도장, 10도 기울임
 * 낭독기에는 테마와 관계없이 "종합 점수 4.5점, 최고예요"로 읽힙니다.
 */
export function ScoreBadge({
  stars,
  date,
  country,
  size = 'lg',
  theme: forced,
  name = '종합 점수',
}: ScoreBadgeProps) {
  const { theme: current } = useTheme()
  const theme = forced ?? current
  const word = scoreWord(stars)
  const label = `${name} ${formatStars(stars)}점${word ? `, ${word}` : ''}`

  if (theme === 'kissaten') {
    // 2026.12.14 → ['2026', '12.14']
    const stampDate = date ? date.split(/\.(.*)/, 2) : null
    return (
      <span
        className={styles.stamp}
        data-size={size}
        data-country={country === 'JP' ? 'jp' : 'kr'}
        role="img"
        aria-label={date ? `${label}, 방문일 ${date}` : label}
      >
        <span className={styles.stampScore}>{formatStars(stars)}</span>
        {stampDate ? (
          // 원형 도장이 좁아 연도와 월·일을 두 줄로 찍습니다 (2026 / 12.14)
          <span className={styles.stampSub}>
            <span className={styles.stampYear}>{stampDate[0]}</span>
            {stampDate[1]}
          </span>
        ) : (
          <span className={styles.stampSub}>{word}</span>
        )}
      </span>
    )
  }

  if (theme === 'lab') {
    return (
      <span className={styles.lab} data-size={size} role="img" aria-label={label}>
        <span className={styles.labScore}>
          {formatStars(stars)}
          {size === 'lg' && <span className={styles.labMax}> / 5</span>}
        </span>
        {size === 'lg' && word && <span className={styles.labWord}>{word}</span>}
      </span>
    )
  }

  return (
    <span className={styles.roastery} data-size={size} role="img" aria-label={label}>
      <span className={styles.number}>{formatStars(stars)}</span>
      {size === 'lg' && (
        <span className={styles.side}>
          <span className={styles.beans}>
            {Array.from({ length: MAX_STARS }, (_, i) => (
              <BeanIcon key={i} state={beanState(stars, i + 1)} size={20} />
            ))}
          </span>
          {word && <span className={styles.word}>{word}</span>}
        </span>
      )}
    </span>
  )
}

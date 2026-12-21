import { useTheme } from '../../theme/ThemeContext'
import styles from './Illustration.module.css'

/*
 * 홈 인사 영역·빈 화면·로그인에 쓰는 테마별 대표 그림 (DESIGN.md 7.1).
 * 시안의 인라인 SVG를 그대로 옮기고, 색은 테마 토큰으로 바꿨습니다.
 */

/**
 * A: 구스넥 주전자, 드리퍼와 서버, 핸드 그라인더, 원두 (손그림 일러스트, 배경 투명, 2026-12-22 사용자 제공).
 * 그림 양옆의 투명 여백을 보여 줄 때 덜어 내 그림을 조금 크게 보입니다 (Illustration.module.css .photo).
 * 화면에 최대 560px로 보이므로 2배 크기(1120×470) WebP를 씁니다. width·height로 자리를 미리 잡아 화면이 밀리지 않습니다.
 */
function RoasteryTools() {
  return (
    <img
      className={`${styles.hero} ${styles.photo}`}
      src="/images/hero-roastery.webp"
      width={1120}
      height={470}
      alt="구스넥 주전자, 드리퍼와 유리 서버, 핸드 그라인더, 커피 원두 그림"
      decoding="async"
    />
  )
}

/**
 * B: 케멕스, 온도계를 단 구스넥 주전자, 저울 위 비커, 줄지어 놓은 원두 (연구 노트풍 일러스트, 배경 투명, 2026-12-22 사용자 제공).
 * 로스터리 그림과 같은 크기·여백이라 같은 방식으로 투명 여백을 덜어 냅니다 (.photo).
 */
function LabBlueprint() {
  return (
    <img
      className={`${styles.hero} ${styles.photo}`}
      src="/images/hero-lab.webp"
      width={1120}
      height={470}
      alt="치수선을 그린 연구 노트처럼 표현한 케멕스, 온도계를 단 구스넥 주전자, 저울 위의 커피 비커, 줄지어 놓은 커피 원두 그림"
      decoding="async"
    />
  )
}

/**
 * C: 여권 표지의 금박 문장 — 드리퍼와 커피 잔, 양옆 원두, 위의 별 (원 밖은 투명, 2026-12-22 사용자 제공).
 * 화면에 150px로 보이므로 3.5배쯤 큰 520×520 WebP를 씁니다.
 */
function KissatenEmblem() {
  return (
    <img
      className={styles.emblem}
      src="/images/hero-kissaten.webp"
      width={520}
      height={520}
      alt="드리퍼에서 커피 잔으로 떨어지는 커피, 양옆의 원두와 위의 별을 새긴 금박 문장"
      decoding="async"
    />
  )
}

export function HeroIllustration() {
  const { theme } = useTheme()
  if (theme === 'lab') return <LabBlueprint />
  if (theme === 'kissaten') return <KissatenEmblem />
  return <RoasteryTools />
}

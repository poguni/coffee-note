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

/** C: 드리퍼·원두·별을 엮은 금박 문장 (1.6px 금색 선, 원형 테두리와 점선 원) */
function KissatenEmblem() {
  return (
    <svg
      className={styles.emblem}
      viewBox="0 0 130 130"
      role="img"
      aria-label="드리퍼, 원두, 별을 엮은 금박 문장"
    >
      <g
        fill="none"
        stroke="var(--cn-accent)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="65" cy="65" r="60" />
        <circle cx="65" cy="65" r="52" strokeDasharray="1 4" />
        <path d="M42 46 H88 L76 70 H54 Z M54 70 L58 90 H72 L76 70 M50 96 H80" />
        <path d="M58 52 L62 64 M65 50 V64 M72 52 L68 64" />
        <ellipse cx="34" cy="78" rx="8" ry="11" transform="rotate(-30 34 78)" />
        <path d="M31 70 C37 75 30 82 37 87" />
        <ellipse cx="96" cy="78" rx="8" ry="11" transform="rotate(30 96 78)" />
        <path d="M99 70 C93 75 100 82 93 87" />
        <path d="M65 22 L68 30 L76 30 L70 35 L72 43 L65 38 L58 43 L60 35 L54 30 L62 30 Z" />
      </g>
    </svg>
  )
}

export function HeroIllustration() {
  const { theme } = useTheme()
  if (theme === 'lab') return <LabBlueprint />
  if (theme === 'kissaten') return <KissatenEmblem />
  return <RoasteryTools />
}

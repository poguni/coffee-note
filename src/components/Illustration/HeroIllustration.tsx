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

/** B: 케멕스, 구스넥 주전자, 저울 설계도와 수치 (1.6px 선, 고정폭 글꼴) */
function LabBlueprint() {
  return (
    <svg
      className={styles.hero}
      viewBox="0 0 540 230"
      role="img"
      aria-label="케멕스, 구스넥 주전자, 저울을 설계도처럼 그린 그림과 93도, 1대 15, 2분 30초 표시"
    >
      <g
        fill="none"
        stroke="var(--cn-ink)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 212 H520" />
        <path d="M70 40 L130 40 L108 110 L130 200 L70 200 L92 110 Z" fill="var(--cn-surface-2)" />
        <path d="M92 110 L108 110 M86 96 H114 M80 126 H120" />
        <path d="M76 168 L124 168 L130 200 L70 200 Z" fill="var(--cn-accent-soft)" />
        <path d="M158 40 V200 M152 40 H164 M152 200 H164" stroke="var(--cn-accent)" />
        <path d="M210 200 L224 120 Q256 106 288 120 L302 200 Z" fill="var(--cn-surface)" />
        <path d="M216 176 C186 170 182 130 186 116 C189 104 178 94 168 92" />
        <path d="M296 130 Q330 136 316 186" />
        <path d="M256 100 V78 M240 78 H272" stroke="var(--cn-accent)" />
        <rect x="360" y="170" width="140" height="30" rx="3" fill="var(--cn-surface)" />
        <rect x="420" y="178" width="66" height="14" fill="var(--cn-ink)" />
        <path d="M380 150 Q430 118 480 150 Z" fill="var(--cn-surface-2)" />
        <path d="M350 212 V224 M510 212 V224 M350 220 H510" stroke="var(--cn-accent)" />
      </g>
      <g fontFamily="IBM Plex Mono, monospace" fontSize="13" fill="var(--cn-ink)">
        <text x="172" y="125">
          H 160
        </text>
        <text x="230" y="70">
          93°C
        </text>
        <text x="398" y="140">
          1 : 15
        </text>
        <text x="426" y="189" fill="var(--cn-accent-soft)" fontSize="11">
          02:30
        </text>
      </g>
    </svg>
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

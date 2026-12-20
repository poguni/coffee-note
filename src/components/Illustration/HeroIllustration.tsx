import { useTheme } from '../../theme/ThemeContext'
import styles from './Illustration.module.css'

/*
 * 홈 인사 영역·빈 화면·로그인에 쓰는 테마별 대표 그림 (DESIGN.md 7.1).
 * 시안의 인라인 SVG를 그대로 옮기고, 색은 테마 토큰으로 바꿨습니다.
 */

/** A: 구스넥 주전자, V60 드리퍼와 서버, 핸드 그라인더, 원두 (2.4px 둥근 끝 선) */
function RoasteryTools() {
  return (
    <svg
      className={styles.hero}
      viewBox="0 0 520 220"
      role="img"
      aria-label="구스넥 주전자, V60 드리퍼와 서버, 핸드 그라인더, 커피 원두 그림"
    >
      <g
        fill="none"
        stroke="var(--cn-ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10 208 H510" strokeDasharray="2 7" />
        <path d="M52 204 L66 116 Q98 100 130 116 L146 204 Z" fill="var(--cn-chip)" />
        <ellipse cx="98" cy="112" rx="33" ry="7" fill="var(--cn-surface)" />
        <circle cx="98" cy="98" r="6" />
        <path d="M140 128 Q186 132 166 190" />
        <path d="M58 176 C26 172 22 128 26 112 C29 98 16 88 4 84" />
        <path d="M210 204 Q204 166 220 146 L292 146 Q308 166 302 204 Z" fill="var(--cn-surface)" />
        <path d="M216 186 Q256 194 296 186" stroke="var(--cn-accent-text)" />
        <path d="M200 98 L312 98 L280 144 L232 144 Z" fill="var(--cn-chip)" />
        <path d="M226 108 L246 136 M256 106 L256 138 M286 108 L266 136" />
        <path d="M312 104 Q332 108 322 128" />
        <path
          d="M240 70 Q232 58 242 46 M258 72 Q250 56 262 40 M276 70 Q268 58 278 46"
          stroke="var(--cn-accent-text)"
        />
        <rect x="356" y="122" width="62" height="82" rx="8" fill="var(--cn-chip)" />
        <path d="M356 150 H418 M356 176 H418" />
        <path d="M362 122 L374 96 L400 96 L412 122 Z" fill="var(--cn-surface)" />
        <path d="M387 96 V72 L440 60" />
        <circle cx="448" cy="58" r="8" fill="var(--cn-kr)" />
      </g>
      <g stroke="var(--cn-ink)" strokeWidth="2">
        <ellipse
          cx="470"
          cy="190"
          rx="10"
          ry="14"
          transform="rotate(35 470 190)"
          fill="var(--cn-kr)"
        />
        <path d="M465 180 C473 186 467 194 476 200" fill="none" stroke="var(--cn-surface)" />
        <ellipse
          cx="496"
          cy="170"
          rx="9"
          ry="12"
          transform="rotate(-20 496 170)"
          fill="var(--cn-rating-on)"
        />
        <path d="M493 161 C500 167 492 174 499 180" fill="none" stroke="var(--cn-surface)" />
        <ellipse
          cx="180"
          cy="196"
          rx="8"
          ry="11"
          transform="rotate(60 180 196)"
          fill="var(--cn-rating-on)"
        />
      </g>
    </svg>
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

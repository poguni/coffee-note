/**
 * 향미 태그 2단계 (PRD 5.4, E-04): 큰 범주 → 세부 태그.
 * 저장 값은 "큰 범주 · 세부"(예: "꽃 · 자스민")이고, 직접 입력한 태그는 적은 그대로 저장합니다.
 * 칩 바탕색은 범주마다 연한 색이며, 글자는 어느 테마에서나 어두운 색으로 둡니다(대비 유지).
 */
export interface FlavorGroup {
  id: string
  label: string
  /** 칩 바탕색 */
  color: string
  tags: string[]
}

export const FLAVOR_GROUPS: FlavorGroup[] = [
  {
    id: 'floral',
    label: '꽃',
    color: '#F0D9E0',
    tags: ['자스민', '장미', '캐모마일', '라벤더', '홍차'],
  },
  {
    id: 'berry',
    label: '베리',
    color: '#E9CFE0',
    tags: ['블루베리', '딸기', '라즈베리', '블랙커런트'],
  },
  {
    id: 'citrus',
    label: '시트러스',
    color: '#F2E2A8',
    tags: ['레몬', '라임', '오렌지', '자몽', '유자'],
  },
  {
    id: 'stone',
    label: '핵과·열대 과일',
    color: '#F6D5BE',
    tags: ['복숭아', '살구', '체리', '자두', '망고', '파인애플', '패션프루트'],
  },
  {
    id: 'apple',
    label: '사과·포도',
    color: '#DDE8C4',
    tags: ['청사과', '빨간 사과', '배', '청포도', '적포도'],
  },
  { id: 'dried', label: '건과일', color: '#E4CDBE', tags: ['건포도', '무화과', '대추'] },
  {
    id: 'sweet',
    label: '단맛',
    color: '#EED9B0',
    tags: ['캐러멜', '꿀', '흑설탕', '메이플 시럽', '바닐라'],
  },
  {
    id: 'choco',
    label: '초콜릿·견과',
    color: '#DCC3A8',
    tags: ['밀크초콜릿', '다크초콜릿', '코코아', '아몬드', '헤이즐넛', '땅콩'],
  },
  { id: 'spice', label: '향신료', color: '#EBCFB0', tags: ['시나몬', '정향', '카다멈', '후추'] },
  {
    id: 'ferment',
    label: '발효',
    color: '#DCCBE3',
    tags: ['와인', '위스키', '럼', '요거트', '술 향'],
  },
  {
    id: 'roast',
    label: '로스팅',
    color: '#D6C4B2',
    tags: ['토스트', '구운 곡물', '스모키', '탄 맛'],
  },
  { id: 'herb', label: '풀·허브', color: '#D3E3CC', tags: ['풀', '허브', '녹차', '생콩'] },
]

/** 직접 입력한 태그의 바탕색 */
export const CUSTOM_FLAVOR_COLOR = '#E8E2D6'

export const MAX_FLAVOR_TAGS = 30

export function flavorTag(group: FlavorGroup, tag: string) {
  return `${group.label} · ${tag}`
}

/** 저장된 태그의 범주 (직접 입력한 태그면 null) */
export function flavorGroupOf(stored: string): FlavorGroup | null {
  const i = stored.indexOf(' · ')
  if (i < 0) return null
  const label = stored.slice(0, i)
  return FLAVOR_GROUPS.find((g) => g.label === label) ?? null
}

export function flavorColor(stored: string) {
  return flavorGroupOf(stored)?.color ?? CUSTOM_FLAVOR_COLOR
}

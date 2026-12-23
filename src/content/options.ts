/**
 * 자세한 기록의 선택지 (PRD 5.2·5.3·5.6·5.7).
 * glossary가 있는 선택지는 칩을 길게 누르면 그 용어의 한 줄 뜻을 보여 줍니다 (PRD 6.2).
 */

export interface Choice {
  id: string
  label: string
  /** 용어 사전 id (길게 눌러 한 줄 설명) */
  glossary?: string
}

/** 가공 방식 (cn_beans.process에 id 저장) */
export const PROCESSES: Choice[] = [
  { id: 'washed', label: '워시드', glossary: 'washed' },
  { id: 'natural', label: '내추럴', glossary: 'natural' },
  { id: 'honey', label: '허니', glossary: 'honey' },
  { id: 'anaerobic', label: '무산소 발효', glossary: 'anaerobic' },
  { id: 'infused', label: '인퓨즈드', glossary: 'infused' },
  { id: 'other', label: '기타' },
]

/** 로스팅 정도 3단계 (cn_beans.roast_level) */
export const ROAST_LEVELS: Choice[] = [
  { id: 'light', label: '라이트', glossary: 'roast_level' },
  { id: 'medium', label: '미디엄', glossary: 'roast_level' },
  { id: 'dark', label: '다크', glossary: 'roast_level' },
]

/** 품종 칩 (직접 입력도 가능, cn_beans.varieties에 글자 그대로 저장) */
export const VARIETIES = [
  '게이샤',
  '74110',
  '74158',
  '버번',
  '카투라',
  '티피카',
  'SL28',
  'SL34',
  '파카마라',
]

/** 산지 국가: 자주 쓰는 나라를 앞에 (입력란 제안 목록) */
export const ORIGIN_COUNTRIES = [
  '에티오피아',
  '케냐',
  '콜롬비아',
  '파나마',
  '과테말라',
  '브라질',
  '코스타리카',
  '엘살바도르',
  '온두라스',
  '르완다',
  '부룬디',
  '인도네시아',
  '예멘',
  '페루',
  '니카라과',
  '멕시코',
  '볼리비아',
  '에콰도르',
  '탄자니아',
  '우간다',
  '중국',
  '베트남',
  '인도',
  '미국(하와이)',
]

/** 질 체크 (PRD 5.3): 저장 값은 "묶음.선택지" (예: acidity.bright) */
export const QUALITY_GROUPS: { id: string; label: string; choices: Choice[] }[] = [
  {
    id: 'acidity',
    label: '산미의 느낌',
    choices: [
      { id: 'bright', label: '상큼함' },
      { id: 'juicy', label: '과즙 같음' },
      { id: 'winey', label: '와인 같음' },
      { id: 'sour', label: '날카롭고 시큼함' },
    ],
  },
  {
    id: 'body',
    label: '바디의 느낌',
    choices: [
      { id: 'silky', label: '실키함' },
      { id: 'creamy', label: '크리미함' },
      { id: 'light', label: '가볍고 깔끔함' },
      { id: 'rough', label: '거칠고 텁텁함' },
    ],
  },
  {
    id: 'finish',
    label: '여운의 느낌',
    choices: [
      { id: 'sweet', label: '달콤하게 남음' },
      { id: 'aromatic', label: '향긋하게 남음' },
      { id: 'bitter', label: '쓰게 남음' },
      { id: 'astringent', label: '떫게 남음', glossary: 'astringency' },
    ],
  },
  {
    id: 'clean',
    label: '깔끔함',
    choices: [
      { id: 'clean', label: '잡맛 없이 깨끗함', glossary: 'clean_cup' },
      { id: 'muddy', label: '약간 탁함' },
      { id: 'off', label: '이상한 맛이 있음' },
    ],
  },
  {
    id: 'balance',
    label: '밸런스',
    choices: [
      { id: 'harmonious', label: '조화로움', glossary: 'balance' },
      { id: 'spiky', label: '한 가지 맛이 튐' },
    ],
  },
]

/** 저장된 질 체크 값 → 보여 줄 글자 */
export function qualityLabel(stored: string): string {
  const [group, choice] = stored.split('.')
  return (
    QUALITY_GROUPS.find((g) => g.id === group)?.choices.find((c) => c.id === choice)?.label ??
    stored
  )
}

/** 재주문 의향·재방문 의향 (PRD 5.6·5.7) */
export const YES_MAYBE_NO: Choice[] = [
  { id: 'yes', label: '예' },
  { id: 'maybe', label: '글쎄' },
  { id: 'no', label: '아니오' },
]

export function yesMaybeNoLabel(id: string | null) {
  return YES_MAYBE_NO.find((c) => c.id === id)?.label ?? null
}

/** 매장 평가 4항목 (cn_visits.rating_*, 원두 아이콘 0.5 단위) */
export const CAFE_RATINGS = [
  { id: 'rating_mood', label: '분위기' },
  { id: 'rating_seat', label: '좌석' },
  { id: 'rating_service', label: '서비스' },
  { id: 'rating_value', label: '가격 대비 만족' },
] as const
export type CafeRatingKey = (typeof CAFE_RATINGS)[number]['id']

/** 매장 특징 태그 14개 (PRD 5.7, cn_cafes.tags에 글자 그대로) */
export const CAFE_TAGS = [
  '원두 선택 가능',
  '핸드드립 가능',
  '원두 판매',
  '로스터리',
  '킷사텐',
  '디저트 맛집',
  '조용함',
  '노트북 가능',
  '주차 가능',
  '반려동물 동반',
  '뷰 맛집',
  '웨이팅 있음',
  '현금만 가능',
  '흡연석 있음',
]

/** 사이즈 제안 (직접 입력 가능) */
export const SIZES = ['S', 'M', 'L', '숏', '톨', '그란데']

/** 매장 국가에 따른 통화 (B-03): 한국 원, 일본 엔 */
export function currencyFor(country: string): { code: string; label: string } {
  return country === 'JP' ? { code: 'JPY', label: '엔' } : { code: 'KRW', label: '원' }
}

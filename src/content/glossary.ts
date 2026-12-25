/**
 * 용어 사전 52개 (PRD 4.3 H-04, 6.6, 부록 A). 디자인 시안(design/*-glossary-*.html)의 29개를 그대로 옮기고,
 * 부록 A의 나머지는 glossaryMore.ts에 더했습니다.
 * 강도 평가 행의 단계 설명 글자도 이 levels를 씁니다 (평가 화면과 용어 사전의 표현을 같게).
 * "내 기록에서는"(H-08, P1)은 정적 데이터가 아니라 기록에서 계산하므로 여기 두지 않습니다.
 */

import { MORE_TERMS } from './glossaryMore'

export type GlossaryCategory = 'taste' | 'bean' | 'brew' | 'shop'

export const GLOSSARY_CATEGORIES: Record<GlossaryCategory, string> = {
  taste: '맛 평가',
  bean: '원두',
  brew: '추출 · 음료',
  shop: '매장 · 일본',
}

export interface JpPhrase {
  ja: string
  /** 한글 발음 */
  read: string
  ko: string
}

export interface GlossaryTerm {
  id: string
  ko: string
  en: string
  ja: string
  category: GlossaryCategory
  /** 한 줄 뜻 */
  summary: string
  /** 이렇게 느껴 보세요 */
  howTo: string
  /** 1~5단계 설명 (강도처럼 단계가 있는 용어만) */
  levels: [string, string, string, string, string] | null
  /** 헷갈리기 쉬운 점 */
  pitfalls: string
  /** 관련 용어 id */
  related: string[]
  /** 일본 카페 문장 (H-07) */
  jpPhrase: JpPhrase | null
}

const BASE_TERMS: GlossaryTerm[] = [
  {
    id: 'aroma',
    ko: '향',
    en: 'Aroma',
    ja: '香り',
    category: 'taste',
    summary:
      '코로 느끼는 커피의 냄새예요. 분쇄 원두의 마른 향(프래그런스)과 물에 닿은 뒤의 향(아로마)으로 나누기도 해요.',
    howTo:
      '마시기 전에 잔을 코 가까이 대고 짧게 여러 번 맡아 보세요. 마신 뒤 코로 숨을 내쉬면 입안에서 올라오는 향도 느껴져요.',
    levels: ['거의 없음', '은은함', '또렷함', '풍성함', '화려함'],
    pitfalls: '향이 강하다고 무조건 좋은 건 아니에요. 어떤 향인지 향미 태그로 함께 남겨요.',
    related: ['flavor', 'cup_notes'],
    jpPhrase: null,
  },
  {
    id: 'acidity',
    ko: '산미',
    en: 'Acidity',
    ja: '酸味',
    category: 'taste',
    summary: '레몬, 사과, 베리처럼 새콤하고 밝은 맛이에요. 커피를 생기 있고 입체적으로 만들어요.',
    howTo: '마신 뒤 혀 양옆이 찡하거나 침이 고이는지 보세요. 조금 식었을 때 더 잘 느껴져요.',
    levels: ['거의 없음', '살짝', '산뜻함', '밝고 생기 있음', '아주 새콤'],
    pitfalls: '좋은 산미(상큼함)와 덜 추출된 시큼함은 달라요. 라이트 로스팅일수록 강한 편이에요.',
    related: ['roast_level', 'balance', 'sweetness'],
    jpPhrase: {
      ja: '酸味が少ないコーヒーはありますか？',
      read: '산미가 스쿠나이 코-히-와 아리마스카',
      ko: '산미가 적은 커피 있나요?',
    },
  },
  {
    id: 'sweetness',
    ko: '단맛',
    en: 'Sweetness',
    ja: '甘み',
    category: 'taste',
    summary: '설탕 없이도 느껴지는 단 느낌이에요. 캐러멜, 꿀, 익은 과일 같은 인상이에요.',
    howTo: '삼킨 뒤 입안이 부드럽고 둥글게 정리되는지 보세요.',
    levels: ['거의 없음', '살짝', '은은함', '뚜렷함', '디저트처럼'],
    pitfalls: '설탕물처럼 단 게 아니라 "단 느낌"이에요. 산미와 함께 있으면 과일 주스 같아요.',
    related: ['acidity', 'balance'],
    jpPhrase: null,
  },
  {
    id: 'bitterness',
    ko: '쓴맛',
    en: 'Bitterness',
    ja: '苦味',
    category: 'taste',
    summary: '다크초콜릿, 자몽 껍질, 탄 맛처럼 쌉쌀한 맛이에요.',
    howTo: '혀 안쪽에서 느껴지고, 삼킨 뒤에도 남는지 보세요.',
    levels: ['거의 없음', '살짝', '적당함', '진함', '탄 맛 가까이'],
    pitfalls: '적당한 쓴맛은 커피의 뼈대예요. 떫음과 함께 오래 남으면 과추출일 수 있어요.',
    related: ['roast_level', 'astringency', 'extraction'],
    jpPhrase: {
      ja: '苦めのコーヒーをお願いします',
      read: '니가메노 코-히-오 오네가이시마스',
      ko: '쓴 편인 커피로 주세요.',
    },
  },
  {
    id: 'body',
    ko: '바디',
    en: 'Body',
    ja: 'ボディ',
    category: 'taste',
    summary: '입에 머금었을 때 느껴지는 무게감과 질감이에요.',
    howTo:
      '2~3초 머금고 혀로 입천장을 살짝 눌러 보세요. 물, 저지방 우유, 전지방 우유를 떠올리며 비교하면 쉬워요.',
    levels: ['물·차', '진한 차', '저지방 우유', '전지방 우유', '시럽·크림'],
    pitfalls:
      '가볍다고 나쁜 커피는 아니에요. 핸드드립·라이트 로스팅은 가볍고, 에스프레소·내추럴은 묵직한 편이에요.',
    related: ['finish', 'flannel_drip', 'natural'],
    jpPhrase: {
      ja: '軽めのコーヒーはありますか？',
      read: '카루메노 코-히-와 아리마스카',
      ko: '가벼운 커피 있나요?',
    },
  },
  {
    id: 'finish',
    ko: '여운',
    en: 'Finish',
    ja: '余韻',
    category: 'taste',
    summary: '삼킨 뒤 입과 코에 남는 맛과 그 길이예요.',
    howTo: '삼키고 코로 천천히 숨을 내쉬며 몇 초 남는지 세어 보세요.',
    levels: ['바로 사라짐', '짧게', '몇 초', '길게', '한참'],
    pitfalls: '길이와 성격은 따로 봐요. 달콤하게 오래 남으면 좋고, 쓰거나 떫게 남으면 아쉬워요.',
    related: ['body', 'astringency'],
    jpPhrase: null,
  },
  {
    id: 'flavor',
    ko: '향미',
    en: 'Flavor',
    ja: '風味',
    category: 'taste',
    summary:
      '혀로 느끼는 맛과 코로 느끼는 향이 합쳐진 전체 인상이에요. "레몬 같다"는 표현이 여기에 해당해요.',
    howTo: '"과일? 꽃? 초콜릿·견과?"처럼 큰 범주부터 고르고, 세부 태그로 좁혀 보세요.',
    levels: null,
    pitfalls: '실제로 그 재료가 들어간 게 아니라, 그런 느낌이 난다는 뜻이에요.',
    related: ['cup_notes', 'aroma'],
    jpPhrase: null,
  },
  {
    id: 'cup_notes',
    ko: '컵 노트',
    en: 'Cup notes',
    ja: 'カップノート',
    category: 'taste',
    summary:
      '로스터가 제시하는 원두의 향미 표현이에요. 원두 카드에 "자스민, 레몬, 홍차"처럼 적혀 있어요.',
    howTo: '먼저 보지 않고 마셔 본 뒤 나중에 비교해 보세요. 하나만 겹쳐도 충분해요.',
    levels: null,
    pitfalls: '다 느껴야 하는 건 아니에요. 사람마다, 그날 추출마다 달라요.',
    related: ['flavor'],
    jpPhrase: null,
  },
  {
    id: 'clean_cup',
    ko: '클린컵',
    en: 'Clean cup',
    ja: 'クリーンカップ',
    category: 'taste',
    summary: '잡맛이나 텁텁함 없이 맛이 투명하게 느껴지는 정도예요.',
    howTo: '처음부터 끝까지 흙냄새, 종이 냄새 같은 이상한 맛이 섞이지 않는지 보세요.',
    levels: null,
    pitfalls: '맛이 약하다는 뜻이 아니라, 맛이 선명하다는 뜻이에요.',
    related: ['washed', 'balance'],
    jpPhrase: null,
  },
  {
    id: 'balance',
    ko: '밸런스',
    en: 'Balance',
    ja: 'バランス',
    category: 'taste',
    summary: '산미, 단맛, 쓴맛, 바디가 서로 잘 어울리는 정도예요.',
    howTo: '어느 한 맛만 튀어서 다른 맛을 가리지 않는지 보세요.',
    levels: null,
    pitfalls: '모든 맛이 같은 세기일 필요는 없어요. 산미가 강해도 단맛이 받쳐 주면 균형이 좋아요.',
    related: ['acidity', 'sweetness'],
    jpPhrase: null,
  },
  {
    id: 'astringency',
    ko: '떫은맛',
    en: 'Astringency',
    ja: '渋み',
    category: 'taste',
    summary: '혀와 입안이 마르고 조이는 듯한 느낌이에요. 덜 익은 감을 먹었을 때와 비슷해요.',
    howTo: '삼킨 뒤 혀가 까끌까끌하거나 입안이 마르는지 보세요.',
    levels: null,
    pitfalls: '맛보다 촉감에 가까워요. 과추출의 신호일 수 있어요.',
    related: ['bitterness', 'finish', 'extraction'],
    jpPhrase: null,
  },
  {
    id: 'specialty',
    ko: '스페셜티 커피',
    en: 'Specialty coffee',
    ja: 'スペシャルティ',
    category: 'bean',
    summary: '재배부터 로스팅까지 품질을 관리해 산지의 개성이 잘 드러나는 고품질 커피예요.',
    howTo: '메뉴판에 산지, 농장, 가공 방식이 자세히 적혀 있다면 스페셜티일 가능성이 커요.',
    levels: null,
    pitfalls:
      '전통적으로 SCA 커핑 80점 이상을 가리켰지만, 2024년 새 평가 방식(CVA)은 점수 하나보다 맛의 묘사를 중시해요.',
    related: ['single_origin', 'cup_notes'],
    jpPhrase: null,
  },
  {
    id: 'single_origin',
    ko: '싱글 오리진',
    en: 'Single origin',
    ja: 'シングルオリジン',
    category: 'bean',
    summary: '한 나라, 한 지역 또는 한 농장의 원두만 쓴 커피예요.',
    howTo: '같은 매장에서 산지가 다른 두 잔을 비교해 보면 차이를 배우기 좋아요.',
    levels: null,
    pitfalls: '블렌드보다 무조건 좋다는 뜻은 아니에요.',
    related: ['blend', 'bean_selection', 'origin'],
    jpPhrase: null,
  },
  {
    id: 'blend',
    ko: '블렌드',
    en: 'Blend',
    ja: 'ブレンド',
    category: 'bean',
    summary: '여러 산지의 원두를 섞어 맛의 균형을 맞춘 커피예요.',
    howTo: '에스프레소와 킷사텐 커피에 많아요. 균형과 단맛을 중심으로 보세요.',
    levels: null,
    pitfalls: '매장의 "하우스 블렌드"는 그 집의 대표 맛이에요.',
    related: ['single_origin', 'kissaten'],
    jpPhrase: {
      ja: 'ブレンドをひとつお願いします',
      read: '브렌도오 히토츠 오네가이시마스',
      ko: '블렌드 하나 주세요.',
    },
  },
  {
    id: 'washed',
    ko: '워시드',
    en: 'Washed',
    ja: 'ウォッシュド',
    category: 'bean',
    summary: '과육을 벗기고 물로 씻어 말리는 가공 방식이에요.',
    howTo: '깔끔하고 산미가 선명한 편이에요. 클린컵을 눈여겨보세요.',
    levels: null,
    pitfalls: '가공 방식은 맛에 큰 영향을 줘요. 좋아하는 가공 방식을 찾으면 취향이 보여요.',
    related: ['natural', 'honey', 'clean_cup', 'processing'],
    jpPhrase: null,
  },
  {
    id: 'natural',
    ko: '내추럴',
    en: 'Natural',
    ja: 'ナチュラル',
    category: 'bean',
    summary: '커피 열매째 말린 뒤 씨앗을 꺼내는 가공 방식이에요.',
    howTo: '과일 같은 단맛, 진한 향, 묵직한 바디가 느껴지는지 보세요.',
    levels: null,
    pitfalls: '발효된 듯한 와인 향이 나기도 해서 호불호가 갈리는 편이에요.',
    related: ['washed', 'anaerobic', 'body'],
    jpPhrase: null,
  },
  {
    id: 'honey',
    ko: '허니',
    en: 'Honey',
    ja: 'ハニー',
    category: 'bean',
    summary: '과육은 벗기되 끈적한 점액질을 남긴 채 말리는 가공 방식이에요.',
    howTo: '워시드의 깔끔함과 내추럴의 단맛 사이 어디쯤인지 느껴 보세요.',
    levels: null,
    pitfalls: '이름과 달리 꿀이 들어가지 않아요.',
    related: ['washed', 'natural'],
    jpPhrase: null,
  },
  {
    id: 'anaerobic',
    ko: '무산소 발효',
    en: 'Anaerobic',
    ja: 'アナエロビック',
    category: 'bean',
    summary: '산소를 차단한 통에서 발효시키는 가공 방식이에요.',
    howTo: '와인, 열대 과일, 시나몬 같은 강렬하고 독특한 향을 찾아보세요.',
    levels: null,
    pitfalls: '향이 화려한 만큼 클린컵이 흐려지기도 해요.',
    related: ['natural', 'flavor'],
    jpPhrase: null,
  },
  {
    id: 'geisha',
    ko: '게이샤',
    en: 'Geisha / Gesha',
    ja: 'ゲイシャ',
    category: 'bean',
    summary: '꽃향과 홍차 같은 우아함으로 유명한 커피 품종이에요. 값이 비싼 편이에요.',
    howTo: '자스민 같은 꽃향, 맑은 산미, 홍차 같은 여운을 느껴 보세요.',
    levels: null,
    pitfalls: '일본의 게이샤와는 관계없고, 에티오피아의 지명에서 온 이름이에요.',
    related: ['specialty', 'aroma', 'variety'],
    jpPhrase: null,
  },
  {
    id: 'roast_level',
    ko: '로스팅 정도',
    en: 'Roast level',
    ja: '焙煎度',
    category: 'bean',
    summary: '생두를 볶은 정도예요. 크게 라이트, 미디엄, 다크로 나눠요.',
    howTo: '라이트는 산미와 꽃·과일 향이, 다크는 쓴맛과 초콜릿·스모키한 향이 두드러져요.',
    levels: ['라이트', '미디엄 라이트', '미디엄', '미디엄 다크', '다크'],
    pitfalls:
      '일본 메뉴에선 浅煎り(아사이리)=라이트, 中煎り(추이리)=미디엄, 深煎り(후카이리)=다크예요.',
    related: ['acidity', 'bitterness', 'jika_baisen'],
    jpPhrase: {
      ja: '浅煎りはありますか？',
      read: '아사이리와 아리마스카',
      ko: '라이트 로스팅 있나요?',
    },
  },
  {
    id: 'hand_drip',
    ko: '핸드드립',
    en: 'Hand drip',
    ja: 'ハンドドリップ',
    category: 'brew',
    summary: '필터에 담은 원두에 손으로 물을 부어 내리는 방식이에요. 푸어오버라고도 해요.',
    howTo: '원두 본연의 향미를 맛보기 좋아요. 식어 가며 변하는 맛을 따라가 보세요.',
    levels: null,
    pitfalls: '같은 원두도 드리퍼와 바리스타에 따라 맛이 달라져요.',
    related: ['v60', 'flannel_drip', 'kalita_wave'],
    jpPhrase: null,
  },
  {
    id: 'v60',
    ko: 'V60',
    en: 'V60 dripper',
    ja: 'V60ドリッパー',
    category: 'brew',
    summary: '원뿔 모양에 큰 구멍 하나가 뚫린 드리퍼예요.',
    howTo: '산미와 향이 선명하게 표현되는 편이에요.',
    levels: null,
    pitfalls: '물 붓는 방식에 따라 맛 차이가 커요.',
    related: ['hand_drip'],
    jpPhrase: null,
  },
  {
    id: 'flannel_drip',
    ko: '넬드립',
    en: 'Flannel drip',
    ja: 'ネルドリップ',
    category: 'brew',
    summary: '융(플란넬) 천 필터로 내리는 방식이에요. 일본 킷사텐의 전통 추출법이에요.',
    howTo: '종이 필터보다 기름 성분이 많이 통과해, 부드럽고 묵직한지 느껴 보세요.',
    levels: null,
    pitfalls: '다크 로스팅 원두와 자주 짝을 이뤄요.',
    related: ['kissaten', 'body', 'hand_drip'],
    jpPhrase: null,
  },
  {
    id: 'espresso',
    ko: '에스프레소',
    en: 'Espresso',
    ja: 'エスプレッソ',
    category: 'brew',
    summary: '곱게 간 원두에 높은 압력으로 물을 통과시켜 짧게 뽑은 진한 커피예요.',
    howTo: '양이 적으니 한 모금씩 나눠 마시며 단맛, 산미, 쓴맛의 균형을 보세요.',
    levels: null,
    pitfalls: '위에 뜬 거품층(크레마)이 두껍다고 무조건 맛있는 건 아니에요.',
    related: ['flat_white', 'blend', 'crema'],
    jpPhrase: null,
  },
  {
    id: 'microfoam',
    ko: '마이크로폼',
    en: 'Microfoam',
    ja: 'マイクロフォーム',
    category: 'brew',
    summary: '거품 입자가 아주 고운 스팀 우유예요. 윤기 있고 매끄러워요.',
    howTo: '입에 닿는 거품이 큰 기포 없이 벨벳처럼 부드러운지 보세요.',
    levels: ['큰 기포', '성김', '보통', '곱고 부드러움', '벨벳 같음'],
    pitfalls: '우유 음료 평가의 "거품 질감" 항목이 바로 이것이에요.',
    related: ['flat_white', 'latte'],
    jpPhrase: null,
  },
  {
    id: 'flat_white',
    ko: '플랫화이트',
    en: 'Flat white',
    ja: 'フラットホワイト',
    category: 'brew',
    summary: '라떼보다 우유가 적고 거품이 얇아 커피 맛이 진한 우유 음료예요.',
    howTo: '"커피 존재감"과 "우유 조화"를 중심으로 평가해 보세요.',
    levels: null,
    pitfalls: '매장마다 비율이 조금씩 달라요.',
    related: ['microfoam', 'espresso'],
    jpPhrase: null,
  },
  {
    id: 'kissaten',
    ko: '킷사텐',
    en: 'Kissaten',
    ja: '喫茶店',
    category: 'shop',
    summary:
      '일본의 전통 다방이에요. 다크 로스팅 블렌드, 넬드립·사이펀, 레트로한 분위기가 특징이에요.',
    howTo: '하우스 블렌드를 먼저 주문해 그 집의 기준 맛을 알아보세요.',
    levels: null,
    pitfalls: '현금만 받거나 흡연석이 있는 곳도 있어요.',
    related: ['flannel_drip', 'blend', 'siphon'],
    jpPhrase: {
      ja: 'ブレンドをひとつお願いします',
      read: '브렌도오 히토츠 오네가이시마스',
      ko: '블렌드 하나 주세요.',
    },
  },
  {
    id: 'jika_baisen',
    ko: '자가배전',
    en: 'Jika baisen',
    ja: '自家焙煎',
    category: 'shop',
    summary: '매장에서 원두를 직접 볶는다는 뜻이에요. 일본 카페 간판에서 자주 볼 수 있어요.',
    howTo: '원두를 사 갈 수 있는지, 로스팅 날짜가 적혀 있는지 확인해 보세요.',
    levels: null,
    pitfalls: '한국에서는 "로스터리 카페"라고 많이 불러요.',
    related: ['roast_level', 'roast_date'],
    jpPhrase: null,
  },
  {
    id: 'bean_selection',
    ko: '원두 선택',
    en: 'Bean selection',
    ja: '豆を選ぶ',
    category: 'shop',
    summary: '핸드드립이나 에스프레소에 쓸 원두를 여러 종류 중에서 고르는 서비스예요.',
    howTo: '처음엔 산미 있는 원두 하나, 고소한 원두 하나를 번갈아 골라 비교해 보세요.',
    levels: null,
    pitfalls: '고르기 어려우면 바리스타에게 추천을 부탁해도 좋아요.',
    related: ['single_origin'],
    jpPhrase: {
      ja: 'おすすめの豆はどれですか？',
      read: '오스스메노 마메와 도레데스카',
      ko: '추천 원두는 어느 거예요?',
    },
  },
]

/** 분류 순서대로 (같은 분류 안에서는 시안의 용어 먼저) */
export const GLOSSARY: GlossaryTerm[] = (
  Object.keys(GLOSSARY_CATEGORIES) as GlossaryCategory[]
).flatMap((c) => [...BASE_TERMS, ...MORE_TERMS].filter((t) => t.category === c))

const BY_ID = new Map(GLOSSARY.map((t) => [t.id, t]))

export function glossaryTerm(id: string): GlossaryTerm | undefined {
  return BY_ID.get(id)
}

/** 검색용으로 글자를 맞춥니다: 소문자, 공백·가운뎃점 제거, 가타카나 → 히라가나 */
export function normalizeQuery(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·・/]/g, '')
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
}

/** 한국어·영어·일본어 어느 것으로도 찾습니다 ("body", "ボディ", "바디"가 같은 용어) */
export function searchGlossary(query: string, category: GlossaryCategory | 'all' = 'all') {
  const q = normalizeQuery(query)
  return GLOSSARY.filter(
    (t) =>
      (category === 'all' || t.category === category) &&
      (!q || normalizeQuery([t.ko, t.en, t.ja, t.summary].join(' ')).includes(q)),
  )
}

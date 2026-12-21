/**
 * 음료 유형별 평가 항목 (PRD 5.3·5.5, 구현 계획 4.8).
 * - 강도 6항목은 용어 사전(glossary)의 뜻·단계를 그대로 씁니다 (평가 화면과 용어 사전의 표현을 같게)
 * - 우유 음료 4항목은 디자인 시안의 도움말을, 크림·시그니처·디카페인 항목은 같은 형식으로 새로 썼습니다 (구현 계획 3장 5)
 */
import type { DrinkType } from './drinks'
import { glossaryTerm } from './glossary'

export type Levels = [string, string, string, string, string]

export interface EvalItem {
  id: string
  label: string
  /** 영어 · 일본어 표기 */
  alt: string
  /** 한 줄 뜻 */
  summary: string
  /** 이렇게 느껴 보세요 */
  howTo: string
  levels: Levels
  /** 헷갈리기 쉬운 점 */
  tip: string
  /** 용어 사전에 같은 용어가 있으면 그 id (관련 용어·일본어 문장을 함께 보여 줌) */
  glossaryId?: string
}

export const INTENSITY_KEYS = [
  'aroma',
  'acidity',
  'sweetness',
  'bitterness',
  'body',
  'finish',
] as const
export type IntensityKey = (typeof INTENSITY_KEYS)[number]

function fromGlossary(id: string): EvalItem {
  const t = glossaryTerm(id)
  if (!t?.levels) throw new Error(`단계가 있는 용어가 아닙니다: ${id}`)
  return {
    id,
    label: t.ko,
    alt: `${t.en} · ${t.ja}`,
    summary: t.summary,
    howTo: t.howTo,
    levels: t.levels,
    tip: t.pitfalls,
    glossaryId: id,
  }
}

const TYPE_ITEMS: EvalItem[] = [
  // 우유 음료 (시안 도움말)
  {
    id: 'coffee_presence',
    label: '커피 존재감',
    alt: 'Coffee presence · コーヒー感',
    summary: '우유나 다른 재료 속에서도 커피 맛이 살아 있는 정도예요.',
    howTo: '첫 모금에 커피 향이 먼저 오는지, 우유나 시럽 맛만 나는지 보세요.',
    levels: ['우유 맛뿐', '약함', '균형', '또렷함', '아주 진함'],
    tip: '플랫화이트는 라떼보다 커피가 진한 편이에요.',
  },
  {
    id: 'milk_balance',
    label: '우유 조화',
    alt: 'Milk balance · ミルクとの調和',
    summary: '커피와 우유가 서로 어울리는 정도예요.',
    howTo: '두 맛이 따로 놀지 않고 하나의 맛으로 느껴지는지 보세요.',
    levels: ['따로 놂', '조금 어색', '무난함', '잘 어울림', '하나처럼'],
    tip: '초콜릿·견과 향의 원두는 우유와 잘 어울려요.',
  },
  {
    id: 'foam',
    label: '거품 질감',
    alt: 'Microfoam · フォーム',
    summary: '스팀 우유 거품(마이크로폼)이 곱고 매끄러운 정도예요.',
    howTo: '입에 닿는 거품이 큰 기포 없이 벨벳처럼 부드러운지 보세요.',
    levels: ['큰 기포', '성김', '보통', '곱고 부드러움', '벨벳 같음'],
    tip: '윤기 나는 고운 거품이어야 라떼 아트도 그려져요.',
    glossaryId: 'microfoam',
  },
  {
    id: 'temperature',
    label: '온도',
    alt: 'Temperature · 温度',
    summary: '마시기 좋은 온도인지예요.',
    howTo: '입에 닿았을 때 뜨겁지 않고 바로 마실 수 있는지 보세요.',
    levels: ['미지근', '조금 낮음', '적당함', '따뜻함', '뜨거움'],
    tip: '우유는 너무 뜨거우면 단맛이 줄어요.',
  },
  // 크림 음료 (새로 씀)
  {
    id: 'cream_texture',
    label: '크림 질감',
    alt: 'Cream texture · クリームの質感',
    summary: '위에 올린 크림이 얼마나 촘촘하고 부드러운지예요.',
    howTo: '첫 모금에 크림만 먼저 맛보세요. 금방 꺼지는지, 쫀쫀하게 버티는지 보세요.',
    levels: ['묽음', '가벼움', '보통', '쫀쫀함', '진하고 매끈함'],
    tip: '마실수록 크림이 커피에 섞이며 맛이 변해요. 처음과 끝을 비교해 보세요.',
  },
  {
    id: 'cream_balance',
    label: '크림 조화',
    alt: 'Cream balance · クリームとの調和',
    summary: '크림과 아래 커피가 함께 어울리는 정도예요.',
    howTo:
      '크림과 커피를 한 모금에 같이 마셔 보세요. 단 크림과 쌉쌀한 커피가 서로 받쳐 주는지 보세요.',
    levels: ['따로 놂', '조금 어색', '무난함', '잘 어울림', '하나처럼'],
    tip: '아인슈페너는 저어 섞지 않고 크림 아래로 커피를 마시는 게 기본이에요.',
  },
  // 시그니처 (새로 씀)
  {
    id: 'originality',
    label: '독창성',
    alt: 'Originality · 独創性',
    summary: '다른 곳에서 맛보기 어려운 새로운 시도인지예요.',
    howTo: '메뉴 설명에 적힌 재료와 실제로 느껴지는 맛을 비교해 보세요.',
    levels: ['흔함', '조금 새로움', '개성 있음', '독특함', '처음 보는 맛'],
    tip: '독특하다고 꼭 맛있는 건 아니에요. 종합 점수와 따로 매겨요.',
  },
  {
    id: 'harmony',
    label: '재료 균형',
    alt: 'Harmony · 素材のバランス',
    summary: '들어간 재료들이 서로 어울리는 정도예요.',
    howTo: '한 재료의 맛이 다른 맛을 덮어 버리지 않는지 보세요.',
    levels: ['따로 놂', '한 재료가 튐', '무난함', '잘 어울림', '완벽한 조화'],
    tip: '시럽이나 과일이 너무 강하면 커피가 묻히기 쉬워요.',
  },
  {
    id: 'visual',
    label: '비주얼',
    alt: 'Visual · 見た目',
    summary: '잔과 층, 장식이 보기 좋게 담겼는지예요.',
    howTo: '마시기 전에 잔을 한번 살펴보세요. 보기만 해도 맛이 기대되는지 보세요.',
    levels: ['아쉬움', '평범함', '깔끔함', '예쁨', '사진 찍고 싶음'],
    tip: '사진을 함께 남기면 나중에 기억하기 좋아요.',
  },
  // 디카페인 (새로 씀)
  {
    id: 'decaf_satisfaction',
    label: '디카페인 만족도',
    alt: 'Decaf satisfaction · デカフェの満足度',
    summary: '일반 원두 커피와 비교했을 때 얼마나 만족스러운지예요.',
    howTo: '평소 즐겨 마시는 일반 커피를 떠올리며 향·단맛·바디가 비어 있지 않은지 보세요.',
    levels: ['많이 아쉬움', '조금 아쉬움', '비슷함', '거의 같음', '구분 못 함'],
    tip: '디카페인도 카페인을 빼는 방식과 원두에 따라 맛이 크게 달라요. 원두 정보도 함께 남겨 보세요.',
  },
]

const ITEMS = new Map<string, EvalItem>([
  ...INTENSITY_KEYS.map((k) => [k, fromGlossary(k)] as const),
  ...TYPE_ITEMS.map((i) => [i.id, i] as const),
])

export function evalItem(id: string): EvalItem {
  const item = ITEMS.get(id)
  if (!item) throw new Error(`평가 항목이 없습니다: ${id}`)
  return item
}

export interface EvalForm {
  /** 강도 6항목 (intensity) */
  intensity: boolean
  /** 질 체크 칩 (qualities) */
  qualities: boolean
  /** 유형별 항목 (type_scores). 단맛은 강도와 같은 도움말을 씁니다 */
  extra: string[]
}

/** 음료 유형별 평가 양식 (구현 계획 4.8 표) */
export const EVAL_FORMS: Record<DrinkType, EvalForm> = {
  black: { intensity: true, qualities: true, extra: [] },
  decaf: { intensity: true, qualities: true, extra: ['decaf_satisfaction'] },
  milk: {
    intensity: false,
    qualities: false,
    extra: ['coffee_presence', 'milk_balance', 'foam', 'sweetness', 'temperature'],
  },
  cream: {
    intensity: false,
    qualities: false,
    extra: ['cream_texture', 'cream_balance', 'sweetness'],
  },
  signature: {
    intensity: false,
    qualities: false,
    extra: ['originality', 'harmony', 'sweetness', 'coffee_presence', 'visual'],
  },
}

export function evalFormFor(drinkType: string): EvalForm {
  return EVAL_FORMS[drinkType as DrinkType] ?? EVAL_FORMS.black
}

type Scores = Record<string, number>

/** 1~5 정수만 남깁니다 */
function onlyLevels(scores: Scores, keys: readonly string[]): Scores {
  const out: Scores = {}
  for (const k of keys) {
    const v = scores[k]
    if (Number.isInteger(v) && v >= 1 && v <= 5) out[k] = v
  }
  return out
}

/**
 * 저장할 평가 값: 음료 유형을 바꿨으면 그 유형에 없는 항목은 버립니다.
 * (예: 블랙 → 우유로 바꾸면 강도·질 체크는 저장하지 않음)
 */
export function scoresForType(
  drinkType: string,
  intensity: Scores,
  typeScores: Scores,
  qualities: string[],
) {
  const form = evalFormFor(drinkType)
  return {
    intensity: form.intensity ? onlyLevels(intensity, INTENSITY_KEYS) : {},
    type_scores: onlyLevels(typeScores, form.extra),
    qualities: form.qualities ? qualities : [],
  }
}

/** 단계 설명 글자 (비어 있으면 null). 강도 행과 용어 사전이 같은 글자를 씁니다 */
export function levelText(levels: readonly string[], value: number | null | undefined) {
  return value && value >= 1 && value <= 5 ? levels[value - 1] : null
}

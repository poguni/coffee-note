/** 카페 추천에서 고르는 취향 (구현 계획 9-1). prompt는 AI에게 보내는 설명 */
export const CAFE_TASTES = [
  { id: 'specialty', label: '스페셜티 매장', prompt: '스페셜티 커피 전문 매장' },
  { id: 'roastery', label: '직접 볶는 로스터리', prompt: '원두를 직접 볶는 로스터리' },
  { id: 'handdrip', label: '핸드드립', prompt: '핸드드립(푸어오버) 커피가 좋은 곳' },
  { id: 'espresso', label: '에스프레소·라테', prompt: '에스프레소와 우유 음료가 좋은 곳' },
  { id: 'light', label: '산뜻한 약배전', prompt: '산미가 산뜻한 약배전 커피를 내는 곳' },
  { id: 'dark', label: '진한 강배전', prompt: '쓴맛과 바디가 진한 강배전 커피를 내는 곳' },
  { id: 'signature', label: '시그니처 음료', prompt: '그 집만의 시그니처 음료가 있는 곳' },
  { id: 'dessert', label: '디저트', prompt: '디저트나 빵이 맛있는 곳' },
  {
    id: 'classic',
    label: '오래된 다방·킷사텐',
    prompt: '오래된 다방이나 킷사텐처럼 역사가 있는 곳',
  },
  { id: 'quiet', label: '조용한 곳', prompt: '조용히 머물기 좋은 곳' },
  { id: 'interior', label: '공간이 멋진 곳', prompt: '건축이나 인테리어, 전망이 인상적인 곳' },
  { id: 'work', label: '작업하기 좋은 곳', prompt: '노트북 작업이나 독서를 하기 좋은 곳' },
] as const

export type CafeTasteId = (typeof CAFE_TASTES)[number]['id']

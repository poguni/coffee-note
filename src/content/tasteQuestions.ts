import { FLAVOR_GROUPS, flavorTag } from './flavors'

/** 답 하나: 다음 질문으로 가거나(next), 향미 태그를 추천하고 끝냅니다(tags) */
export type TasteAnswer = { label: string } & ({ next: string } | { tags: string[] })

export interface TasteQuestion {
  text: string
  answers: TasteAnswer[]
}

/** "범주 id:세부, 세부" → 저장하는 태그들. 없는 이름이면 바로 알 수 있게 오류를 냅니다 */
function pick(groupId: string, ...names: string[]): string[] {
  const group = FLAVOR_GROUPS.find((g) => g.id === groupId)
  return names.map((n) => {
    if (!group?.tags.includes(n)) throw new Error(`향미 태그가 없습니다: ${groupId} ${n}`)
    return flavorTag(group, n)
  })
}

export const FIRST_QUESTION = 'start'

/** 질문형 맛 표현 도우미 (PRD E-08): 두세 번 답하면 향미 태그를 추천합니다 */
export const TASTE_QUESTIONS: Record<string, TasteQuestion> = {
  start: {
    text: '첫인상은 어디에 가까웠나요?',
    answers: [
      { label: '새콤하거나 과일 같아요', next: 'fruit' },
      { label: '달콤해요', next: 'sweet' },
      { label: '고소하거나 쌉쌀해요', next: 'nutty' },
      { label: '꽃이나 차, 풀 향이 나요', next: 'floral' },
      { label: '술이나 향신료처럼 독특해요', next: 'unique' },
    ],
  },
  fruit: {
    text: '레몬처럼 새콤했나요, 사과처럼 산뜻했나요?',
    answers: [
      { label: '레몬·오렌지처럼 새콤해요', next: 'citrus' },
      {
        label: '사과·포도처럼 산뜻해요',
        tags: pick('apple', '청사과', '빨간 사과', '배', '청포도', '적포도'),
      },
      {
        label: '딸기·블루베리처럼 새콤달콤해요',
        tags: pick('berry', '딸기', '블루베리', '라즈베리', '블랙커런트'),
      },
      { label: '복숭아·망고처럼 물기 많고 달아요', next: 'juicy' },
      { label: '말린 과일처럼 진하게 달아요', tags: pick('dried', '건포도', '무화과', '대추') },
    ],
  },
  citrus: {
    text: '침이 고일 만큼 짜릿했나요, 달콤함도 있었나요?',
    answers: [
      { label: '짜릿하게 새콤해요', tags: pick('citrus', '레몬', '라임') },
      { label: '새콤하면서 달아요', tags: pick('citrus', '오렌지', '유자') },
      { label: '새콤하고 끝이 쌉쌀해요', tags: pick('citrus', '자몽') },
    ],
  },
  juicy: {
    text: '여름 과일 같았나요, 열대 과일 같았나요?',
    answers: [
      {
        label: '복숭아·체리 같은 여름 과일',
        tags: pick('stone', '복숭아', '살구', '체리', '자두'),
      },
      {
        label: '망고·파인애플 같은 열대 과일',
        tags: pick('stone', '망고', '파인애플', '패션프루트'),
      },
    ],
  },
  sweet: {
    text: '어떤 단맛에 가까웠나요?',
    answers: [
      { label: '꿀처럼 맑고 가벼워요', tags: pick('sweet', '꿀', '메이플 시럽') },
      { label: '캐러멜·흑설탕처럼 진해요', tags: pick('sweet', '캐러멜', '흑설탕') },
      { label: '바닐라처럼 부드러워요', tags: pick('sweet', '바닐라') },
      { label: '초콜릿 같아요', next: 'choco' },
      { label: '말린 과일 같아요', tags: pick('dried', '건포도', '무화과', '대추') },
    ],
  },
  nutty: {
    text: '고소함과 쌉쌀함 중 어느 쪽이었나요?',
    answers: [
      { label: '볶은 견과처럼 고소해요', tags: pick('choco', '아몬드', '헤이즐넛', '땅콩') },
      { label: '초콜릿처럼 쌉쌀하고 달아요', next: 'choco' },
      { label: '구운 빵·곡물 같아요', tags: pick('roast', '토스트', '구운 곡물') },
      { label: '연기나 탄 맛이 나요', tags: pick('roast', '스모키', '탄 맛') },
    ],
  },
  choco: {
    text: '부드러운 초콜릿인가요, 진한 초콜릿인가요?',
    answers: [
      { label: '우유가 든 부드러운 초콜릿', tags: pick('choco', '밀크초콜릿') },
      { label: '쌉쌀하고 진한 초콜릿', tags: pick('choco', '다크초콜릿', '코코아') },
    ],
  },
  floral: {
    text: '꽃향기인가요, 차나 풀에 가까운가요?',
    answers: [
      { label: '화사한 꽃향기', tags: pick('floral', '자스민', '장미', '라벤더') },
      { label: '홍차나 꽃차 같아요', tags: pick('floral', '홍차', '캐모마일') },
      { label: '녹차·허브처럼 싱그러워요', tags: pick('herb', '녹차', '허브') },
      { label: '풀이나 덜 익은 콩 같아요', tags: pick('herb', '풀', '생콩') },
    ],
  },
  unique: {
    text: '무엇이 가장 먼저 떠올랐나요?',
    answers: [
      { label: '와인이나 과일주', tags: pick('ferment', '와인', '술 향') },
      { label: '위스키·럼 같은 독한 술', tags: pick('ferment', '위스키', '럼') },
      { label: '요거트처럼 시큼하고 부드러워요', tags: pick('ferment', '요거트') },
      { label: '시나몬·후추 같은 향신료', tags: pick('spice', '시나몬', '정향', '카다멈', '후추') },
    ],
  },
}

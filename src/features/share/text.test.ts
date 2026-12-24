import { expect, test } from 'vitest'
import { wrapLines } from './text'

const measure = (s: string) => [...s].length

test('카드 글: 띄어쓰기에서 줄을 나눈다', () => {
  expect(wrapLines('에티오피아 구지 함벨라', 8, 3, measure)).toEqual(['에티오피아 구지', '함벨라'])
  expect(wrapLines('짧은 글', 8, 1, measure)).toEqual(['짧은 글'])
  expect(wrapLines('', 8, 1, measure)).toEqual([])
})

test('카드 글: 폭보다 긴 단어는 글자에서 나누고, 넘치면 말줄임표로 끝낸다', () => {
  expect(wrapLines('喫茶ソワレ珈琲店', 5, 2, measure)).toEqual(['喫茶ソワレ', '珈琲店'])
  expect(wrapLines('가나다 라마바 사아자', 3, 2, measure)).toEqual(['가나다', '라마…'])
})

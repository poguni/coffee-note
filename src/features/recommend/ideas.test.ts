import { describe, expect, it } from 'vitest'
import { buildPrompt, IdeaParseError, parseIdeas } from './ideas'

const asked = { country: 'JP', city: '교토' } as const
const answer = (cafes: unknown, extra = {}) => JSON.stringify({ cafes, ...extra })

describe('buildPrompt', () => {
  it('고른 취향만 넣고, 고르지 않으면 대중적인 카페를 부탁한다', () => {
    const picked = buildPrompt({ ...asked, tastes: ['handdrip'] })
    expect(picked).toContain('일본 교토')
    expect(picked).toContain('핸드드립')
    expect(picked).not.toContain('디저트')
    expect(picked).not.toContain('대중적으로 인기')
    expect(buildPrompt({ ...asked, tastes: [] })).toContain('대중적으로 인기 있는 카페')
  })

  it('도시에 따옴표가 있어도 양식 JSON이 깨지지 않는다', () => {
    const prompt = buildPrompt({ country: 'KR', city: '서울 "성수"', tastes: [] })
    const block = prompt.split('```json')[1].split('```')[0]
    expect(JSON.parse(block)).toMatchObject({ country: 'KR', city: '서울 "성수"' })
  })
})

describe('parseIdeas', () => {
  it('앞뒤에 다른 글이 있어도 JSON만 읽는다', () => {
    const json = answer([{ name: '喫茶ソワレ', name_ko: '소와레', query: '喫茶ソワレ 京都' }])
    for (const text of [json, `찾았어요.\n\`\`\`json\n${json}\n\`\`\`\n끝`, `결과: ${json} 입니다`])
      expect(parseIdeas(text, asked).ideas).toEqual([
        {
          name: '喫茶ソワレ',
          nameKo: '소와레',
          area: null,
          reason: null,
          menu: null,
          url: null,
          query: '喫茶ソワレ 京都',
        },
      ])
  })

  it('프롬프트만 넣으면 추천으로 읽지 않고, 프롬프트와 답을 함께 넣으면 답을 읽는다', () => {
    const prompt = buildPrompt({ ...asked, tastes: [] })
    expect(() => parseIdeas(prompt, asked)).toThrow('AI가 준 답을 붙여')
    const json = answer([{ name: 'A' }]).replace('{', '{"format":"coffee-note-cafes",')
    for (const text of [[prompt, '```json', json, '```'].join('\n'), `${prompt}\n${json}`])
      expect(parseIdeas(text, asked).ideas.map((i) => i.name)).toEqual(['A'])
    // 화면에서 긁어 코드 블록 표시가 사라진 대화
    const plain = `${prompt.replaceAll('```', '')}\n${json}`
    expect(parseIdeas(plain, asked).ideas.map((i) => i.name)).toEqual(['A'])
  })

  it('답에 적힌 나라·도시를 먼저 쓰고, 없거나 모르는 값이면 물은 값을 쓴다', () => {
    const cafes = [{ name: 'A' }]
    expect(parseIdeas(answer(cafes, { country: 'KR', city: '전주' }), asked)).toMatchObject({
      country: 'KR',
      city: '전주',
    })
    const fallback = parseIdeas(answer(cafes, { country: 'US' }), asked)
    expect(fallback).toMatchObject(asked)
    expect(fallback.ideas[0].query).toBe('A 교토')
  })

  it('이름 없는 항목과 겹치는 이름은 빼고, 웹 주소가 아닌 링크는 버린다', () => {
    const { ideas } = parseIdeas(
      answer([
        null,
        { reason: '이름 없음' },
        { name: 'A', url: 'javascript:alert(1)' },
        { name: 'A' },
        { name: 'B', url: 'https://example.com/b' },
      ]),
      asked,
    )
    expect(ideas.map((i) => [i.name, i.url])).toEqual([
      ['A', null],
      ['B', 'https://example.com/b'],
    ])
  })

  it.each(['', '추천할 곳이 없어요', '{"cafes": [{"name": "A"', '{"items": []}', '{"cafes": []}'])(
    '읽을 수 없는 답은 안내 문장으로 알린다: %s',
    (text) => expect(() => parseIdeas(text, asked)).toThrow(IdeaParseError),
  )
})

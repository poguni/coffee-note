import { describe, expect, test } from 'vitest'
import { makeRecord } from '../../test/records'
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filterOptions,
  filterRecords,
  filtersToParams,
  groupByMonth,
  parseFilters,
  type RecordFilters,
} from './filter'

const mono = makeRecord({
  id: 'mono',
  flavorTags: ['꽃 · 자스민', '시트러스 · 레몬'],
  bean: { name: '구지 함벨라', roaster: '프릳츠', process: 'washed', origin_country: '에티오피아' },
  stars: 4.5,
  visitedAt: '2026-12-14',
})
const soiree = makeRecord({
  id: 'soiree',
  name: 'ゼリーポンチ',
  drinkType: 'signature',
  note: '젤리가 반짝',
  flavorTags: ['베리 · 딸기', '솜사탕'],
  bean: { process: 'natural', origin_country: '브라질' },
  stars: 3.5,
  visitedAt: '2024-01-15',
  visit: {
    ratings: { rating_mood: 0, rating_seat: 0, rating_service: 0, rating_value: 0 },
    revisit: null,
    memo: '창가 자리',
  },
  cafe: { id: 'c2', name: '喫茶ソワレ', name_alias: '소와레', country: 'JP', city: '교토' },
})
const all = [mono, soiree]
const ids = (f: Partial<RecordFilters>) =>
  filterRecords(all, { ...EMPTY_FILTERS, ...f }).map((r) => r.id)

describe('검색 (L-02)', () => {
  test('매장명·별칭·음료명·원두명·로스터리·감상·방문 메모로 찾는다', () => {
    expect(ids({ q: '모노' })).toEqual(['mono'])
    expect(ids({ q: '소와레' })).toEqual(['soiree'])
    expect(ids({ q: '함벨라' })).toEqual(['mono'])
    expect(ids({ q: '프릳츠' })).toEqual(['mono'])
    expect(ids({ q: '반짝' })).toEqual(['soiree'])
    expect(ids({ q: '창가' })).toEqual(['soiree'])
  })

  test('일본어는 가타카나·히라가나, 대소문자·띄어쓰기를 가리지 않는다', () => {
    expect(ids({ q: 'ぜりー' })).toEqual(['soiree'])
    expect(ids({ q: 'ソワレ' })).toEqual(['soiree'])
    expect(ids({ q: '모노 로스' })).toEqual(['mono'])
  })
})

test('두 칸에 걸친 글자로는 찾지 않는다 (매장 이름 끝 + 음료 이름 앞)', () => {
  expect(ids({ q: '로스터스에티오피아' })).toEqual([])
})

describe('필터 (L-03)', () => {
  test('국가·음료 유형·가공 방식·산지·점수·기간', () => {
    expect(ids({ country: 'JP' })).toEqual(['soiree'])
    expect(ids({ type: 'signature' })).toEqual(['soiree'])
    expect(ids({ process: 'washed' })).toEqual(['mono'])
    expect(ids({ origin: '브라질' })).toEqual(['soiree'])
    expect(ids({ min: 4 })).toEqual(['mono'])
    expect(ids({ from: '2025-01-01' })).toEqual(['mono'])
    expect(ids({ to: '2024-01-15' })).toEqual(['soiree'])
  })

  test('향미는 큰 범주면 그 범주 태그 모두, 아니면 직접 적은 태그 그대로', () => {
    expect(ids({ flavor: '베리' })).toEqual(['soiree'])
    expect(ids({ flavor: '꽃' })).toEqual(['mono'])
    expect(ids({ flavor: '솜사탕' })).toEqual(['soiree'])
  })

  test('범주 이름과 같게 직접 적은 태그도 그 범주로 찾고, 고를 값에는 한 번만 나온다', () => {
    const custom = makeRecord({ id: 'custom', flavorTags: ['꽃'] })
    expect(
      filterRecords([mono, custom], { ...EMPTY_FILTERS, flavor: '꽃' }).map((r) => r.id),
    ).toEqual(['mono', 'custom'])
    expect(filterOptions([mono, custom]).flavors).toEqual(['꽃', '시트러스'])
  })

  test('여러 필터는 모두 맞아야 한다', () => {
    expect(ids({ country: 'JP', min: 4 })).toEqual([])
    expect(ids({ q: '소와레', process: 'natural' })).toEqual(['soiree'])
  })

  test('고를 값은 내 기록에 있는 것만', () => {
    const o = filterOptions(all)
    expect(o.processes.map((p) => p.id)).toEqual(['washed', 'natural'])
    expect(o.origins).toEqual(['브라질', '에티오피아'])
    expect(o.flavors).toEqual(['꽃', '베리', '시트러스', '솜사탕'])
  })
})

describe('주소에 남기기', () => {
  test('필터 → 주소 → 필터가 같고, 빈 값은 남기지 않는다', () => {
    const f: RecordFilters = {
      ...EMPTY_FILTERS,
      q: '소와레',
      country: 'JP',
      min: 3.5,
      from: '2024-01-01',
    }
    const params = filtersToParams(f)
    expect(params.toString()).toBe(
      'q=%EC%86%8C%EC%99%80%EB%A0%88&country=JP&from=2024-01-01&min=3.5',
    )
    expect(parseFilters(params)).toEqual(f)
    expect(activeFilterCount(f)).toBe(3)
  })

  test('잘못된 값은 버린다', () => {
    const f = parseFilters(new URLSearchParams('country=TW&type=constructor&min=9&from=어제'))
    expect(f).toEqual(EMPTY_FILTERS)
  })
})

test('타임라인은 방문한 달마다 묶는다', () => {
  expect(groupByMonth(all).map((g) => [g.label, g.records.length])).toEqual([
    ['2026년 12월', 1],
    ['2024년 1월', 1],
  ])
})

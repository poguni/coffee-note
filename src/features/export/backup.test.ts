import { expect, test } from 'vitest'
import { makeRecord } from '../../test/records'
import { backupRecords, cleanRow, csvCell, toCsv, type Backup } from './backup'

test('내보내는 행: 계정 id를 빼고, 구글 매장의 좌표는 빼고 카카오 매장의 좌표는 남긴다', () => {
  const base = { id: 'c', user_id: 'u', lat: 1, lng: 2, coords_fetched_at: 'x' }
  expect(cleanRow({ ...base, provider: 'google', provider_place_id: 'p' })).toEqual({
    id: 'c',
    provider: 'google',
    provider_place_id: 'p',
  })
  expect(
    cleanRow({ id: 'p', user_id: 'u', storage_path: 'u/v/a.webp', thumb_path: 'u/v/t.webp' }),
  ).toEqual({ id: 'p', storage_path: 'v/a.webp', thumb_path: 'v/t.webp' })
  expect(cleanRow({ ...base, provider: 'kakao' })).toMatchObject({ lat: 1, lng: 2 })
})

test('CSV 칸: 쉼표·따옴표·줄바꿈을 감싸고 수식으로 시작하는 글자를 막는다', () => {
  expect(csvCell('산미, "좋음"\n끝')).toBe('"산미, ""좋음""\n끝"')
  expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
  expect(csvCell('＝1+1')).toBe("'＝1+1")
  expect(csvCell(-3)).toBe('-3')
  expect(csvCell(null)).toBe('')
})

test('CSV: 한 잔이 한 줄이고 모든 줄의 칸 수가 같다', () => {
  const csv = toCsv([
    makeRecord({
      seq: 42,
      intensity: { body: 3 },
      typeScores: { old_item: 2 },
      qualities: ['acidity.bright'],
      bean: { process: 'washed', roast_level: 'light', origin_country: '케냐' },
    }),
  ])
  expect(csv.startsWith('\uFEFF기록 번호,방문일,')).toBe(true)
  const [head, row] = csv.slice(1).trimEnd().split('\r\n')
  const cell = (name: string) => row.split(',')[head.split(',').indexOf(name)]
  expect(row.split(',')).toHaveLength(head.split(',').length)
  expect(['기록 번호', '바디', '유형별 평가', '질 체크', '가공 방식', '로스팅'].map(cell)).toEqual([
    'KR-0042',
    '3',
    'old_item 2',
    '상큼함',
    '워시드',
    '라이트',
  ])
})

test('백업의 표를 한 잔으로 잇고, 방문이 없는 잔은 뺀다', () => {
  const b = {
    cn_cafes: [{ id: 'c1', name: '모노', country: 'KR' }],
    cn_visits: [{ id: 'v1', cafe_id: 'c1', visited_at: '2026-12-01' }],
    cn_beans: [{ id: 'b1', name: '구지' }],
    cn_drinks: [
      { id: 'd1', visit_id: 'v1', bean_id: 'b1', overall: 9, seq: 1 },
      { id: 'd2', visit_id: 'gone', bean_id: null, overall: 9, seq: 2 },
    ],
    cn_photos: [],
  } as unknown as Backup
  const records = backupRecords(b)
  expect(records).toHaveLength(1)
  expect(records[0]).toMatchObject({ stars: 4.5, cafe: { name: '모노' }, bean: { name: '구지' } })
})

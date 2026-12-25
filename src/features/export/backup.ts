import { BREW_METHODS, DRINK_TYPE_LABEL, type DrinkType } from '../../content/drinks'
import { INTENSITY_KEYS, evalItem } from '../../content/evalItems'
import {
  CAFE_RATINGS,
  PROCESSES,
  qualityLabel,
  ROAST_LEVELS,
  yesMaybeNoLabel,
} from '../../content/options'
import { recordNo } from '../../lib/recordNo'
import { formatStars } from '../../lib/score'
import { supabase } from '../../lib/supabase'
import { type DrinkRow, toDrinkRecord, type VisitRow } from '../record/api'
import type { Bean, Cafe, DrinkRecord, Photo } from '../record/types'

/** 데이터 내보내기 (PRD B-04, 구현 계획 7-4). cn_ 표의 내 행만 읽습니다 */

export type Row = Record<string, unknown> & { id: string }
export const TABLES = [
  'cn_cafes',
  'cn_visits',
  'cn_beans',
  'cn_drinks',
  'cn_photos',
  'cn_bean_purchases',
  'cn_collections',
  'cn_collection_cafes',
] as const
export type Table = (typeof TABLES)[number]
const PAGE = 1000

export interface Backup {
  app: 'coffee-note'
  version: 1
  exported_at: string
  cn_cafes: Row[]
  cn_visits: Row[]
  cn_beans: Row[]
  cn_drinks: Row[]
  cn_photos: Row[]
  cn_bean_purchases: Row[]
  cn_collections: Row[]
  /** 컬렉션과 매장을 잇는 표라 id가 없습니다 */
  cn_collection_cafes: Omit<Row, 'id'>[]
}

async function fetchTable(table: Table, userId: string): Promise<Row[]> {
  const rows: Row[] = []
  // 여러 번에 나눠 읽어도 빠지거나 겹치지 않게 기본 키 순서로 읽습니다
  const [key, key2] = table === 'cn_collection_cafes' ? ['collection_id', 'cafe_id'] : ['id', 'id']
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('user_id', userId)
      .order(key)
      .order(key2)
      .range(from, from + PAGE - 1)
    if (error) throw error
    const page = data as unknown as Row[]
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

/** 사진 경로의 첫 폴더(계정 id)를 뗍니다 */
const withoutUser = (path: unknown) => String(path).replace(/^[^/]*\//, '')

/** 파일에 넣을 행: 계정 id는 빼고(사진 경로에서도), 구글 매장의 좌표는 오래 보관할 수 없어(약관 30일) 뺍니다 */
export function cleanRow(row: Row): Row {
  const { user_id: _user, ...rest } = row
  void _user
  if (rest.provider === 'google') {
    delete rest.lat
    delete rest.lng
    delete rest.coords_fetched_at
  }
  if ('storage_path' in rest) {
    rest.storage_path = withoutUser(rest.storage_path)
    rest.thumb_path = withoutUser(rest.thumb_path)
  }
  return rest as Row
}

export async function fetchBackup(userId: string): Promise<Backup> {
  const lists = await Promise.all(TABLES.map((t) => fetchTable(t, userId)))
  const [cafes, visits, beans, drinks, photos, purchases, collections, collectionCafes] = lists.map(
    (rows) => rows.map(cleanRow),
  )
  return {
    app: 'coffee-note',
    version: 1,
    exported_at: new Date().toISOString(),
    cn_cafes: cafes,
    cn_visits: visits,
    cn_beans: beans,
    cn_drinks: drinks,
    cn_photos: photos,
    cn_bean_purchases: purchases,
    cn_collections: collections,
    cn_collection_cafes: collectionCafes,
  }
}

/** 매장·방문·원두·잔·사진 표를 한 잔 단위로 잇습니다 (최근 방문 먼저, 한 방문 안에서는 기록한 순서) */
export function backupRecords(b: Backup): DrinkRecord[] {
  const cafes = new Map(b.cn_cafes.map((c) => [c.id, c]))
  const beans = new Map(b.cn_beans.map((x) => [x.id, x]))
  const visits = new Map(b.cn_visits.map((v) => [v.id, v]))
  return b.cn_drinks
    .flatMap((d) => {
      const visit = visits.get(String(d.visit_id))
      const cafe = visit && cafes.get(String(visit.cafe_id))
      // 읽는 사이에 다른 기기에서 지운 방문의 잔은 뺍니다
      if (!visit || !cafe) return []
      const row = {
        ...visit,
        cafe: cafe as unknown as Cafe,
        photos: b.cn_photos.filter((p) => p.visit_id === visit.id) as unknown as Photo[],
      } as unknown as VisitRow
      const drink = { ...d, bean: (beans.get(String(d.bean_id)) ?? null) as Bean | null }
      return [toDrinkRecord(drink as unknown as DrinkRow, row)]
    })
    .sort((a, b) => b.visitedAt.localeCompare(a.visitedAt) || a.seq - b.seq)
}

type Cell = string | number | null | undefined
const list = (values: string[]) => values.join(', ')
const labelOf = (choices: { id: string; label: string }[], id: string | null | undefined) =>
  choices.find((c) => c.id === id)?.label ?? id

/** CSV의 열 (한 잔이 한 줄) */
const COLUMNS: [string, (r: DrinkRecord) => Cell][] = [
  ['기록 번호', (r) => recordNo(r.cafe.country, r.seq)],
  ['방문일', (r) => r.visitedAt],
  ['나라', (r) => (r.cafe.country === 'JP' ? '일본' : '한국')],
  ['도시', (r) => r.cafe.city],
  ['동네', (r) => r.cafe.district],
  ['매장', (r) => r.cafe.name],
  ['매장 별칭', (r) => r.cafe.name_alias],
  ['음료', (r) => r.name],
  ['음료 유형', (r) => DRINK_TYPE_LABEL[r.drinkType as DrinkType] ?? r.drinkType],
  ['추출 방식', (r) => (r.brewMethod ? (BREW_METHODS[r.brewMethod]?.ko ?? r.brewMethod) : null)],
  ['온도', (r) => r.temperature?.toUpperCase()],
  ['사이즈', (r) => r.size],
  ['가격', (r) => r.price],
  ['통화', (r) => r.currency],
  ['종합 점수', (r) => r.stars],
  ['다시 주문', (r) => yesMaybeNoLabel(r.reorder)],
  ['한 줄 감상', (r) => r.note],
  ['향미', (r) => list(r.flavorTags)],
  ['블라인드 향미', (r) => list(r.blindTags)],
  ...INTENSITY_KEYS.map((k): [string, (r: DrinkRecord) => Cell] => [
    evalItem(k).label,
    (r) => r.intensity[k],
  ]),
  [
    '유형별 평가',
    (r) => list(Object.entries(r.typeScores).map(([k, v]) => `${itemLabel(k)} ${v}`)),
  ],
  ['질 체크', (r) => list(r.qualities.map(qualityLabel))],
  ['원두', (r) => r.bean?.name],
  ['로스터리', (r) => r.bean?.roaster],
  ['산지 국가', (r) => r.bean?.origin_country],
  ['산지 지역', (r) => r.bean?.origin_region],
  ['품종', (r) => list(r.bean?.varieties ?? [])],
  ['가공 방식', (r) => labelOf(PROCESSES, r.bean?.process)],
  ['로스팅', (r) => labelOf(ROAST_LEVELS, r.bean?.roast_level)],
  ['컵 노트', (r) => list(r.bean?.roaster_notes ?? [])],
  ...CAFE_RATINGS.map(({ id, label }): [string, (r: DrinkRecord) => Cell] => [
    `매장 ${label}`,
    (r) => (r.visit.ratings[id] > 0 ? formatStars(r.visit.ratings[id]) : null),
  ]),
  ['다시 방문', (r) => yesMaybeNoLabel(r.visit.revisit)],
  ['방문 메모', (r) => r.visit.memo],
  ['매장 특징', (r) => list(r.cafe.tags)],
  ['사진 수', (r) => r.photos.length],
]

/** 지금은 없는 옛 평가 항목이 저장되어 있어도 내보내기가 멈추지 않게 */
function itemLabel(id: string): string {
  try {
    return evalItem(id).label
  } catch {
    return id
  }
}

/** 쉼표·따옴표·줄바꿈을 감싸고, 엑셀이 글자를 수식으로 실행하지 않게 앞에 '를 붙입니다 */
export function csvCell(value: Cell): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return String(value)
  const text = /^[=+\-@＝＋－＠\t\r\n]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** 엑셀이 한글을 바로 읽도록 맨 앞에 BOM을 넣습니다 */
export function toCsv(records: DrinkRecord[]): string {
  const lines = [
    COLUMNS.map(([name]) => csvCell(name)),
    ...records.map((r) => COLUMNS.map(([, get]) => csvCell(get(r)))),
  ]
  return `\uFEFF${lines.map((l) => l.join(',')).join('\r\n')}\r\n`
}

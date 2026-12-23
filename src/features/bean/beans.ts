import { normalizeQuery } from '../../content/glossary'
import type { Bean, DrinkRecord } from '../record/types'

/** 원두 하나와 그 원두를 마신 기록 (최신순) */
export interface BeanUse {
  bean: Bean
  records: DrinkRecord[]
}

/** 원두 이름. 이름을 적지 않았으면 산지나 로스터리로 대신합니다 */
export function beanLabel(bean: Bean): string {
  const origin = [bean.origin_country, bean.origin_region].filter(Boolean).join(' ')
  return bean.name || origin || (bean.roaster && `${bean.roaster} 원두`) || '이름 없는 원두'
}

/** 기록(최신순)을 원두마다 모읍니다. 최근에 마신 원두가 먼저 */
export function groupBeans(records: DrinkRecord[]): BeanUse[] {
  const uses = new Map<string, BeanUse>()
  for (const r of records) {
    if (!r.bean) continue
    const use = uses.get(r.bean.id)
    if (use) use.records.push(r)
    else uses.set(r.bean.id, { bean: r.bean, records: [r] })
  }
  return [...uses.values()]
}

/** 원두 찾기: 원두 이름·로스터리·산지·마신 매장 (한글·일본어 글자 맞춤은 전체 기록 검색과 같음) */
export function searchBeans(uses: BeanUse[], query: string): BeanUse[] {
  const q = normalizeQuery(query)
  if (!q) return uses
  return uses.filter(({ bean, records }) =>
    [
      bean.name,
      bean.roaster,
      bean.origin_country,
      bean.origin_region,
      ...records.flatMap((r) => [r.cafe.name, r.cafe.name_alias]),
    ].some((v) => v && normalizeQuery(v).includes(q)),
  )
}

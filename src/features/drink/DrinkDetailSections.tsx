import { useState, type ReactNode } from 'react'
import { helpForItem, helpForTerm, type HelpContent } from '../../components/HelpSheet/help'
import { HelpButton, HelpSheet, TermButton } from '../../components/HelpSheet/HelpSheet'
import { IntensityMeter } from '../../components/IntensityMeter/IntensityMeter'
import { DRINK_TYPE_LABEL, type DrinkType } from '../../content/drinks'
import { INTENSITY_KEYS, evalFormFor, evalItem, levelText } from '../../content/evalItems'
import { flavorColor } from '../../content/flavors'
import { glossaryTerm } from '../../content/glossary'
import {
  CAFE_RATINGS,
  PROCESSES,
  ROAST_LEVELS,
  qualityLabel,
  yesMaybeNoLabel,
} from '../../content/options'
import { formatStars } from '../../lib/score'
import type { DrinkRecord } from '../record/types'
import styles from './DrinkDetailSections.module.css'

interface Open {
  key: string
  content: HelpContent
  current: number | null
}

function Term({ id, label, onOpen }: { id?: string; label: string; onOpen: (o: Open) => void }) {
  const term = id ? glossaryTerm(id) : undefined
  if (!term) return <>{label}</>
  return (
    <TermButton
      onClick={() => onOpen({ key: `term:${term.id}`, content: helpForTerm(term), current: null })}
    >
      {label}
    </TermButton>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

/**
 * 한 잔 상세의 자세한 내용 (구현 계획 2-8): 원두 정보 · 평가(강도 또는 유형별 항목) · 질 체크 · 향미 · 매장 평가.
 * 용어에는 점선 밑줄을, 평가 항목에는 ⓘ를 달아 도움말 시트를 엽니다. 한 잔 상세 화면과 데스크톱 홈 패널이 함께 씁니다.
 */
export function DrinkDetailSections({ record }: { record: DrinkRecord }) {
  const [open, setOpen] = useState<Open | null>(null)
  const form = evalFormFor(record.drinkType)
  const bean = record.bean
  const process = PROCESSES.find((p) => p.id === bean?.process)
  const roast = ROAST_LEVELS.find((r) => r.id === bean?.roast_level)

  const rated = [
    ...(form.intensity ? INTENSITY_KEYS.map((k) => ({ id: k, value: record.intensity[k] })) : []),
    ...form.extra.map((k) => ({ id: k, value: record.typeScores[k] })),
  ].filter((r) => typeof r.value === 'number')

  const drinkFacts = [
    record.size && ['사이즈', record.size],
    record.price !== null && [
      '가격',
      `${record.price.toLocaleString('ko-KR')}${record.currency === 'JPY' ? '엔' : '원'}`,
    ],
    record.reorder && ['다시 주문', yesMaybeNoLabel(record.reorder)],
  ].filter(Boolean) as [string, string][]

  const ratings = CAFE_RATINGS.filter((r) => record.visit.ratings[r.id] > 0)
  const hasCafe =
    ratings.length > 0 || record.visit.revisit || record.cafe.tags.length > 0 || record.visit.memo

  return (
    <div className={styles.sections}>
      {bean && (
        <section aria-labelledby={`bean-${record.id}`} className={styles.section}>
          <h2 id={`bean-${record.id}`} className={styles.title}>
            원두 정보
          </h2>
          <dl className={styles.list}>
            {bean.name && <Row label="원두">{bean.name}</Row>}
            {bean.roaster && <Row label="로스터리">{bean.roaster}</Row>}
            {(bean.origin_country || bean.origin_region) && (
              <Row label="산지">
                {[bean.origin_country, bean.origin_region].filter(Boolean).join(' · ')}
              </Row>
            )}
            {bean.is_blend !== null && (
              <Row label="구성">
                <Term
                  id={bean.is_blend ? 'blend' : 'single_origin'}
                  label={bean.is_blend ? '블렌드' : '싱글 오리진'}
                  onOpen={setOpen}
                />
              </Row>
            )}
            {bean.varieties.length > 0 && <Row label="품종">{bean.varieties.join(', ')}</Row>}
            {process && (
              <Row label="가공 방식">
                <Term id={process.glossary} label={process.label} onOpen={setOpen} />
              </Row>
            )}
            {roast && (
              <Row label="로스팅">
                <Term id="roast_level" label={roast.label} onOpen={setOpen} />
              </Row>
            )}
            {bean.roaster_notes.length > 0 && (
              <Row label="컵 노트">
                <Term id="cup_notes" label={bean.roaster_notes.join(', ')} onOpen={setOpen} />
              </Row>
            )}
          </dl>
        </section>
      )}

      {rated.length > 0 && (
        <section aria-labelledby={`eval-${record.id}`} className={styles.section}>
          <h2 id={`eval-${record.id}`} className={styles.title}>
            {form.intensity
              ? '강도 평가'
              : `${DRINK_TYPE_LABEL[record.drinkType as DrinkType]} 평가`}
            {form.intensity && <span className={styles.sub}>개수 = 강도</span>}
          </h2>
          <ul className={styles.meters}>
            {rated.map(({ id, value }) => {
              const item = evalItem(id)
              const key = `item:${id}`
              return (
                <li key={id} className={styles.meterRow}>
                  <span className={styles.meterLabel}>
                    {item.label}
                    <HelpButton
                      label={item.label}
                      open={open?.key === key}
                      onClick={() =>
                        setOpen({ key, content: helpForItem(item), current: value ?? null })
                      }
                    />
                  </span>
                  <IntensityMeter value={value} label={item.label} levels={item.levels} />
                  <span className={styles.levelText} aria-hidden="true">
                    {levelText(item.levels, value)}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {(record.qualities.length > 0 || record.flavorTags.length > 0 || drinkFacts.length > 0) && (
        <section aria-labelledby={`taste-${record.id}`} className={styles.section}>
          <h2 id={`taste-${record.id}`} className={styles.title}>
            맛과 느낌
          </h2>
          {record.flavorTags.length > 0 && (
            <ul className={styles.chips} aria-label="향미">
              {record.flavorTags.map((t) => (
                <li key={t} className={styles.flavor} style={{ background: flavorColor(t) }}>
                  {t}
                </li>
              ))}
            </ul>
          )}
          {record.qualities.length > 0 && (
            <ul className={styles.chips} aria-label="질 체크">
              {record.qualities.map((q) => (
                <li key={q} className={styles.chip}>
                  {qualityLabel(q)}
                </li>
              ))}
            </ul>
          )}
          {drinkFacts.length > 0 && (
            <dl className={styles.list}>
              {drinkFacts.map(([k, v]) => (
                <Row key={k} label={k}>
                  {v}
                </Row>
              ))}
            </dl>
          )}
        </section>
      )}

      {hasCafe && (
        <section aria-labelledby={`cafe-${record.id}`} className={styles.section}>
          <h2 id={`cafe-${record.id}`} className={styles.title}>
            매장 평가
          </h2>
          <dl className={styles.list}>
            {ratings.map((r) => (
              <Row key={r.id} label={r.label}>
                {formatStars(record.visit.ratings[r.id])} / 5
              </Row>
            ))}
            {record.visit.revisit && (
              <Row label="다시 올래요?">{yesMaybeNoLabel(record.visit.revisit)}</Row>
            )}
            {record.visit.memo && <Row label="방문 메모">{record.visit.memo}</Row>}
          </dl>
          {record.cafe.tags.length > 0 && (
            <ul className={styles.chips} aria-label="매장 특징">
              {record.cafe.tags.map((t) => (
                <li key={t} className={styles.chip}>
                  {t}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {open && (
        <HelpSheet
          key={open.key}
          content={open.content}
          current={open.current}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}

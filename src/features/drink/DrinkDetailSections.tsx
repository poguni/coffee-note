import { useState } from 'react'
import { Link } from 'react-router'
import { helpForItem } from '../../components/HelpSheet/help'
import { HelpButton, HelpSheet } from '../../components/HelpSheet/HelpSheet'
import { MIN_AXES, ratedAxes } from '../../components/RadarChart/radar'
import { IntensityMeter } from '../../components/IntensityMeter/IntensityMeter'
import { DRINK_TYPE_LABEL, type DrinkType } from '../../content/drinks'
import { INTENSITY_KEYS, evalFormFor, evalItem, levelText } from '../../content/evalItems'
import { flavorColor } from '../../content/flavors'
import { CAFE_RATINGS, qualityLabel, yesMaybeNoLabel } from '../../content/options'
import { formatStars } from '../../lib/score'
import type { DrinkRecord } from '../record/types'
import { BeanFacts, Row, type OpenHelp } from './BeanFacts'
import { BlindResult } from './BlindResult'
import { TasteRadar } from './TasteRadar'
import styles from './DrinkDetailSections.module.css'

/**
 * 한 잔 상세의 자세한 내용 (구현 계획 2-8): 원두 정보 · 평가(강도 또는 유형별 항목) · 질 체크 · 향미 · 매장 평가.
 * 용어에는 점선 밑줄을, 평가 항목에는 ⓘ를 달아 도움말 시트를 엽니다. 한 잔 상세 화면과 데스크톱 홈 패널이 함께 씁니다.
 */
export function DrinkDetailSections({ record }: { record: DrinkRecord }) {
  const [open, setOpen] = useState<OpenHelp | null>(null)
  const form = evalFormFor(record.drinkType)
  const bean = record.bean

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
          <BeanFacts bean={bean} onOpen={setOpen} />
          <Link to={`/beans/${bean.id}`} className={styles.more}>
            이 원두로 마신 기록 모아 보기
          </Link>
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

      {form.intensity && ratedAxes(record.intensity) >= MIN_AXES && (
        <section aria-labelledby={`radar-${record.id}`} className={styles.section}>
          <h2 id={`radar-${record.id}`} className={styles.title}>
            맛 레이더
          </h2>
          <TasteRadar key={record.id} record={record} />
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

      {record.blindTags.length > 0 && (
        <section aria-labelledby={`blind-${record.id}`} className={styles.section}>
          <h2 id={`blind-${record.id}`} className={styles.title}>
            블라인드 비교
          </h2>
          <BlindResult blindTags={record.blindTags} notes={bean?.roaster_notes ?? []} />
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

import { useId, useState } from 'react'
import { Chip } from '../../components/Chip/Chip'
import { helpForItem, helpForTerm, type HelpContent } from '../../components/HelpSheet/help'
import { HelpButton } from '../../components/HelpSheet/HelpSheet'
import { ScoreInput } from '../../components/ScoreBadge/ScoreInput'
import ui from '../../components/ui.module.css'
import { BREW_METHODS, DRINK_TYPE_LABEL, type DrinkType } from '../../content/drinks'
import { INTENSITY_KEYS, evalFormFor, evalItem } from '../../content/evalItems'
import { glossaryTerm } from '../../content/glossary'
import {
  ORIGIN_COUNTRIES,
  PROCESSES,
  QUALITY_GROUPS,
  ROAST_LEVELS,
  SIZES,
  VARIETIES,
  YES_MAYBE_NO,
  currencyFor,
} from '../../content/options'
import { BeanPicker } from '../bean/BeanPicker'
import type { BeanUse } from '../bean/beans'
import { LabelReader } from '../label/LabelReader'
import { beanDraftFrom, EMPTY_BEAN, type BeanDraft, type DrinkDraft } from './api'
import { EvalRow } from './EvalRow'
import { NoteExamples } from '../record/NoteExamples'
import { BlindPanel } from './BlindPanel'
import { FlavorPicker } from './FlavorPicker'
import { TagInput, TagList } from './TagInput'
import styles from './VisitEditPage.module.css'

export type DrinkErrors = Partial<Record<'name' | 'stars', string>>

/** 도움말을 연 곳 (잔 key + 항목 id) */
export interface HelpTarget {
  key: string
  content: HelpContent
  current: number | null
}

const tipOf = (glossary?: string) => (glossary ? glossaryTerm(glossary)?.summary : undefined)

/** 누르면 사라지는 원두 버튼들: 초점을 원두 이름 칸으로 옮깁니다 */
const focusBeanName = (button: HTMLElement) =>
  button.closest('details')?.querySelector<HTMLInputElement>('input:not([type="file"])')?.focus()

const toggleIn = (list: string[], v: string) =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v]

/**
 * 한 잔 입력 (PRD R-02·R-04): 음료 정보 → 종합 점수 → 원두 정보 → 유형별 평가 → 향미 → 감상.
 * 음료 유형을 바꾸면 평가 양식이 바뀌고, 저장할 때 그 유형에 없는 값은 버립니다.
 */
export function DrinkEditor({
  index,
  drink,
  country,
  beginner,
  beans,
  beansFailed,
  hideNotes,
  loadBeanPhoto,
  errors,
  helpKey,
  onChange,
  onRemove,
  onHelp,
}: {
  index: number
  drink: DrinkDraft
  country: string
  beginner: boolean
  /** 마셨던 원두 (R-07) */
  beans: BeanUse[]
  /** 원두 목록을 불러오지 못함 (다른 기록도 쓰는지 알 수 없음) */
  beansFailed: boolean
  /** 컵 노트를 가림 (이 잔이나 같은 원두의 다른 잔이 블라인드로 고르는 중, E-07) */
  hideNotes: boolean
  /** 이 방문에 올려 둔 원두 카드 사진 (P-06) */
  loadBeanPhoto?: () => Promise<Blob>
  errors: DrinkErrors
  /** 지금 열린 도움말의 열쇠 (ⓘ 반전 표시) */
  helpKey: string | null
  onChange: (patch: Partial<DrinkDraft>) => void
  /** 잔이 하나뿐이면 없음 */
  onRemove?: () => void
  onHelp: (target: HelpTarget) => void
}) {
  const id = useId()
  // 원두 칸은 처음에 원두가 있을 때만 펼쳐 둡니다 (그 뒤에는 사용자가 연 그대로)
  const [beanOpenAtStart] = useState(Boolean(drink.beanId))
  const [pickingBean, setPickingBean] = useState(false)
  // 이 원두를 함께 쓰는 다른 기록 수
  const sharedWith =
    beans.find((b) => b.bean.id === drink.beanId)?.records.filter((r) => r.id !== drink.id)
      .length ?? 0
  const form = evalFormFor(drink.drinkType)
  const setBean = (patch: Partial<BeanDraft>) => onChange({ bean: { ...drink.bean, ...patch } })
  const headingId = `${id}-h`
  const keyOf = (itemId: string) => `${drink.key}:${itemId}`

  function evalRow(itemId: string, source: 'intensity' | 'typeScores') {
    const item = evalItem(itemId)
    const value = drink[source][itemId] ?? null
    return (
      <EvalRow
        key={itemId}
        item={item}
        value={value}
        beginner={beginner}
        helpOpen={helpKey === keyOf(itemId)}
        onHelp={() => onHelp({ key: keyOf(itemId), content: helpForItem(item), current: value })}
        onChange={(v) => {
          const next = { ...drink[source] }
          if (v === null) delete next[itemId]
          else next[itemId] = v
          onChange({ [source]: next })
        }}
      />
    )
  }

  /** 용어가 있는 질문 제목 옆 ⓘ */
  function termHelp(glossaryId: string) {
    const term = glossaryTerm(glossaryId)!
    return (
      <HelpButton
        label={term.ko}
        open={helpKey === keyOf(glossaryId)}
        onClick={() =>
          onHelp({ key: keyOf(glossaryId), content: helpForTerm(term), current: null })
        }
      />
    )
  }

  return (
    <section className={styles.drink} aria-labelledby={headingId}>
      <header className={styles.drinkHead}>
        <h2 id={headingId} className={styles.drinkTitle}>
          {index + 1}잔째{drink.name.trim() && ` · ${drink.name.trim()}`}
        </h2>
        {onRemove && (
          <button type="button" className={ui.btnSecondary} onClick={onRemove}>
            이 잔 빼기
          </button>
        )}
      </header>

      {/* 음료 정보 */}
      <div className={styles.fieldGrid}>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-name`}>
            음료 이름 <span className={styles.req}>(필수)</span>
          </label>
          <input
            id={`${id}-name`}
            className={ui.input}
            value={drink.name}
            maxLength={100}
            data-drink-name={drink.key}
            aria-invalid={Boolean(errors.name) || undefined}
            aria-describedby={errors.name ? `${id}-name-err` : undefined}
            onChange={(e) => onChange({ name: e.target.value })}
          />
          {errors.name && (
            <p id={`${id}-name-err`} className={ui.alert} role="alert">
              {errors.name}
            </p>
          )}
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-size`}>
            사이즈
          </label>
          <input
            id={`${id}-size`}
            className={ui.input}
            value={drink.size}
            maxLength={20}
            list={`${id}-sizes`}
            onChange={(e) => onChange({ size: e.target.value })}
          />
          <datalist id={`${id}-sizes`}>
            {SIZES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div className={ui.field}>
          <label className={ui.label} htmlFor={`${id}-price`}>
            가격 ({currencyFor(country).label})
          </label>
          <input
            id={`${id}-price`}
            className={ui.input}
            inputMode="numeric"
            value={drink.price}
            onChange={(e) => onChange({ price: e.target.value.replace(/[^\d]/g, '').slice(0, 9) })}
          />
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={ui.label}>음료 유형</legend>
        <div className={styles.chips}>
          {(Object.keys(DRINK_TYPE_LABEL) as DrinkType[]).map((t) => (
            <Chip
              key={t}
              pressed={drink.drinkType === t}
              onToggle={() => onChange({ drinkType: t })}
            >
              {DRINK_TYPE_LABEL[t]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={ui.label}>추출 방식</legend>
        <div className={styles.chips}>
          {Object.entries(BREW_METHODS).map(([m, name]) => (
            <Chip
              key={m}
              pressed={drink.brewMethod === m}
              // 핸드드립·넬드립 말고는 추출 방식 id와 용어 id가 같습니다
              tip={tipOf({ pour_over: 'hand_drip', flannel: 'flannel_drip' }[m] ?? m)}
              onToggle={() => onChange({ brewMethod: drink.brewMethod === m ? null : m })}
            >
              {name.ko}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={ui.label}>온도</legend>
        <div className={styles.chips}>
          {(['hot', 'ice'] as const).map((tp) => (
            <Chip
              key={tp}
              pressed={drink.temperature === tp}
              onToggle={() => onChange({ temperature: drink.temperature === tp ? null : tp })}
            >
              {tp.toUpperCase()}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className={styles.scoreRow}>
        <h3 id={`${id}-score`} className={ui.label}>
          종합 점수 <span className={styles.req}>(필수)</span>
        </h3>
        <ScoreInput
          value={drink.stars}
          onChange={(stars) => onChange({ stars })}
          labelledBy={`${id}-score`}
          invalid={Boolean(errors.stars)}
          describedBy={errors.stars ? `${id}-score-err` : undefined}
        />
        {errors.stars && (
          <p id={`${id}-score-err`} className={ui.alert} role="alert">
            {errors.stars}
          </p>
        )}
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={ui.label}>다시 주문할래요?</legend>
        <div className={styles.chips}>
          {YES_MAYBE_NO.map((c) => (
            <Chip
              key={c.id}
              pressed={drink.reorder === c.id}
              onToggle={() =>
                onChange({
                  reorder: drink.reorder === c.id ? null : (c.id as DrinkDraft['reorder']),
                })
              }
            >
              {c.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      {/* 원두 정보 (PRD 5.2, 모두 선택 입력) */}
      <details className={styles.details} open={beanOpenAtStart || undefined}>
        <summary className={styles.summary}>원두 정보</summary>
        {(beans.length > 0 || drink.beanId) && (
          <div className={styles.beanActions}>
            {beans.length > 0 && (
              <button
                type="button"
                className={ui.btnSecondary}
                onClick={() => setPickingBean(true)}
              >
                마셨던 원두에서 고르기
              </button>
            )}
            {drink.beanId && (
              <button
                type="button"
                className={ui.btnSecondary}
                onClick={(e) => {
                  focusBeanName(e.currentTarget)
                  onChange({ beanId: null, bean: EMPTY_BEAN })
                }}
              >
                원두 빼기
              </button>
            )}
          </div>
        )}
        {(sharedWith > 0 || (drink.beanId && beansFailed)) && (
          <div className={`${ui.notice} ${styles.shared}`}>
            <p>
              {sharedWith > 0
                ? `다른 기록 ${sharedWith}잔과 함께 쓰는 원두예요. 여기서 고치면 그 기록에도 함께 바뀌어요.`
                : '다른 기록도 이 원두를 쓰는지 확인하지 못했어요. 함께 쓰고 있으면 고친 내용이 그 기록에도 바뀌어요.'}
            </p>
            <button
              type="button"
              className={styles.clear}
              onClick={(e) => {
                focusBeanName(e.currentTarget)
                onChange({ beanId: null })
              }}
            >
              이 잔만 따로 적기
            </button>
          </div>
        )}
        {/* 다른 원두로 바꾸면 읽던 것을 멈추도록 key를 둡니다 */}
        <LabelReader
          key={drink.beanId}
          bean={drink.bean}
          drinkName={drink.name}
          loadPhoto={loadBeanPhoto}
          // 답은 한참 뒤에 오므로, 지금 값에 합치는 setBean 대신 최신 값으로 채운 원두를 받습니다
          onFill={(bean) => onChange({ bean })}
        />
        <div className={styles.fieldGrid}>
          <TextInput
            label="원두 이름"
            value={drink.bean.name}
            max={100}
            placeholder="예: 에티오피아 예가체프 코체레"
            onChange={(name) => setBean({ name })}
          />
          <TextInput
            label="로스터리"
            value={drink.bean.roaster}
            max={100}
            onChange={(roaster) => setBean({ roaster })}
          />
          <TextInput
            label="산지 국가"
            value={drink.bean.originCountry}
            max={50}
            suggestions={ORIGIN_COUNTRIES}
            onChange={(originCountry) => setBean({ originCountry })}
          />
          <TextInput
            label="지역 · 농장"
            value={drink.bean.originRegion}
            max={100}
            onChange={(originRegion) => setBean({ originRegion })}
          />
        </div>

        <fieldset className={styles.fieldset}>
          <legend className={ui.label}>싱글 오리진 · 블렌드</legend>
          <div className={styles.chips}>
            {[
              { v: false, label: '싱글 오리진', g: 'single_origin' },
              { v: true, label: '블렌드', g: 'blend' },
            ].map((o) => (
              <Chip
                key={o.label}
                pressed={drink.bean.isBlend === o.v}
                tip={tipOf(o.g)}
                onToggle={() => setBean({ isBlend: drink.bean.isBlend === o.v ? null : o.v })}
              >
                {o.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={ui.label}>품종</legend>
          <div className={styles.chips}>
            {VARIETIES.map((v) => (
              <Chip
                key={v}
                pressed={drink.bean.varieties.includes(v)}
                tip={v === '게이샤' ? tipOf('geisha') : undefined}
                onToggle={() =>
                  setBean({ varieties: toggleIn(drink.bean.varieties, v).slice(0, 10) })
                }
              >
                {v}
              </Chip>
            ))}
          </div>
          <TagInput
            label="품종 직접 적기"
            placeholder="목록에 없는 품종"
            max={40}
            onAdd={(added) =>
              setBean({
                varieties: [
                  ...drink.bean.varieties,
                  ...added.filter((a) => !drink.bean.varieties.includes(a)),
                ].slice(0, 10),
              })
            }
          />
          {drink.bean.varieties.length >= 10 && (
            <p className={styles.chipHint} role="status">
              품종은 10개까지 적을 수 있어요.
            </p>
          )}
          <TagList
            tags={drink.bean.varieties.filter((v) => !VARIETIES.includes(v))}
            label="직접 적은 품종"
            onRemove={(t) => setBean({ varieties: drink.bean.varieties.filter((v) => v !== t) })}
          />
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={ui.label}>가공 방식</legend>
          <p className={styles.chipHint}>칩을 길게 누르면 짧은 설명이 나와요.</p>
          <div className={styles.chips}>
            {PROCESSES.map((p) => (
              <Chip
                key={p.id}
                pressed={drink.bean.process === p.id}
                tip={tipOf(p.glossary)}
                onToggle={() => setBean({ process: drink.bean.process === p.id ? null : p.id })}
              >
                {p.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={`${ui.label} ${styles.legendRow}`}>
            로스팅 정도 {termHelp('roast_level')}
          </legend>
          <div className={styles.chips}>
            {ROAST_LEVELS.map((r) => (
              <Chip
                key={r.id}
                pressed={drink.bean.roastLevel === r.id}
                onToggle={() =>
                  setBean({
                    roastLevel:
                      drink.bean.roastLevel === r.id ? null : (r.id as BeanDraft['roastLevel']),
                  })
                }
              >
                {r.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <div className={styles.fieldset}>
          <span className={`${ui.label} ${styles.legendRow}`}>
            로스터 컵 노트 {termHelp('cup_notes')}
          </span>
          {hideNotes ? (
            <p className={ui.notice}>
              향미를 먼저 고르는 중이라 컵 노트를 가렸어요.{' '}
              {drink.blindFrom
                ? '아래 향미 태그에서 공개할 수 있어요.'
                : '같은 원두를 쓰는 다른 잔에서 공개할 수 있어요.'}
            </p>
          ) : (
            <>
              <TagInput
                label="로스터 컵 노트"
                placeholder="예: 자스민, 레몬, 홍차"
                max={40}
                onAdd={(added) =>
                  setBean({
                    roasterNotes: [
                      ...drink.bean.roasterNotes,
                      ...added.filter((a) => !drink.bean.roasterNotes.includes(a)),
                    ].slice(0, 20),
                  })
                }
              />
              <TagList
                tags={drink.bean.roasterNotes}
                label="로스터 컵 노트"
                onRemove={(t) =>
                  setBean({ roasterNotes: drink.bean.roasterNotes.filter((v) => v !== t) })
                }
              />
            </>
          )}
        </div>
      </details>

      {/* 유형별 평가 (구현 계획 4.8) */}
      <section className={styles.evalBox} aria-labelledby={`${id}-eval`}>
        <h3 id={`${id}-eval`} className={styles.evalTitle}>
          {form.intensity ? '강도 평가' : `${DRINK_TYPE_LABEL[drink.drinkType]} 평가`}
          <span className={styles.evalSub}>
            {form.intensity ? '개수 = 강도, 좋고 나쁨이 아니에요' : '1~5단계, 모두 선택 입력'}
          </span>
        </h3>
        {form.intensity && INTENSITY_KEYS.map((k) => evalRow(k, 'intensity'))}
        {form.extra.map((k) => evalRow(k, 'typeScores'))}
      </section>

      {form.qualities && (
        <section className={styles.fieldset} aria-labelledby={`${id}-q`}>
          <h3 id={`${id}-q`} className={ui.label}>
            질 체크 <span className={styles.chipHint}>어떤 느낌이었나요? (여러 개 가능)</span>
          </h3>
          {QUALITY_GROUPS.map((g) => (
            <div key={g.id} className={styles.qualityGroup} role="group" aria-label={g.label}>
              <span className={styles.qualityLabel} aria-hidden="true">
                {g.label}
              </span>
              <div className={styles.chips}>
                {g.choices.map((c) => {
                  const v = `${g.id}.${c.id}`
                  return (
                    <Chip
                      key={v}
                      pressed={drink.qualities.includes(v)}
                      tip={tipOf(c.glossary)}
                      onToggle={() => onChange({ qualities: toggleIn(drink.qualities, v) })}
                    >
                      {c.label}
                    </Chip>
                  )
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      <section className={styles.fieldset} aria-labelledby={`${id}-flavor`}>
        <h3 id={`${id}-flavor`} className={`${ui.label} ${styles.legendRow}`}>
          향미 태그 {termHelp('flavor')}
        </h3>
        <BlindPanel drink={drink} hideNotes={hideNotes} onChange={onChange} />
        <FlavorPicker tags={drink.flavorTags} onChange={(flavorTags) => onChange({ flavorTags })} />
      </section>

      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-note`}>
          한 줄 감상
        </label>
        <textarea
          id={`${id}-note`}
          className={ui.input}
          rows={2}
          maxLength={200}
          value={drink.note}
          onChange={(e) => onChange({ note: e.target.value })}
        />
        <NoteExamples
          inputId={`${id}-note`}
          value={drink.note}
          onChange={(note) => onChange({ note })}
        />
      </div>

      {pickingBean && (
        <BeanPicker
          beans={beans}
          onClose={() => setPickingBean(false)}
          onPick={(bean) => {
            const loaded = beanDraftFrom(bean)
            onChange({ beanId: bean.id, bean: loaded, beanBase: loaded })
            setPickingBean(false)
          }}
        />
      )}
    </section>
  )
}

function TextInput({
  label,
  value,
  max,
  placeholder,
  suggestions,
  onChange,
}: {
  label: string
  value: string
  max: number
  placeholder?: string
  suggestions?: string[]
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div className={ui.field}>
      <label className={ui.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={ui.input}
        value={value}
        maxLength={max}
        placeholder={placeholder}
        list={suggestions ? `${id}-list` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {suggestions && (
        <datalist id={`${id}-list`}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  )
}

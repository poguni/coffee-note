import { useState } from 'react'
import { Chip } from '../../components/Chip/Chip'
import {
  FLAVOR_GROUPS,
  MAX_FLAVOR_TAGS,
  flavorColor,
  flavorTag,
  type FlavorGroup,
} from '../../content/flavors'
import { TasteHelper } from './TasteHelper'
import { TagInput, TagList } from './TagInput'
import ui from '../../components/ui.module.css'
import styles from './VisitEditPage.module.css'

/**
 * 향미 태그 2단계 (PRD E-04, 5.4): 큰 범주를 먼저 고르면 그 범주의 세부 태그가 펼쳐집니다.
 * 목록에 없는 향미는 직접 적어 더합니다.
 */
export function FlavorPicker({
  tags,
  onChange,
}: {
  tags: string[]
  onChange: (tags: string[]) => void
}) {
  const [open, setOpen] = useState<FlavorGroup | null>(null)
  const [asking, setAsking] = useState(false)
  const toggle = (tag: string) =>
    onChange(
      tags.includes(tag)
        ? tags.filter((t) => t !== tag)
        : tags.length < MAX_FLAVOR_TAGS
          ? [...tags, tag]
          : tags,
    )
  const countIn = (g: FlavorGroup) => tags.filter((t) => t.startsWith(`${g.label} · `)).length

  const add = (added: string[]) =>
    onChange([...tags, ...added.filter((t) => !tags.includes(t))].slice(0, MAX_FLAVOR_TAGS))

  return (
    <div className={styles.flavor}>
      <button
        type="button"
        className={`${ui.btnSecondary} ${styles.helperBtn}`}
        aria-haspopup="dialog"
        onClick={() => setAsking(true)}
      >
        표현이 어려우면 질문으로 찾기
      </button>
      <div className={styles.chips} role="group" aria-label="향미 큰 범주">
        {FLAVOR_GROUPS.map((g) => {
          const n = countIn(g)
          return (
            <Chip
              key={g.id}
              color={g.color}
              pressed={open?.id === g.id}
              onToggle={() => setOpen(open?.id === g.id ? null : g)}
            >
              {g.label}
              {n > 0 && <span className={styles.count}> {n}</span>}
            </Chip>
          )
        })}
      </div>
      {open && (
        <div className={styles.chips} role="group" aria-label={`${open.label} 세부 향미`}>
          {open.tags.map((t) => (
            <Chip
              key={t}
              color={open.color}
              pressed={tags.includes(flavorTag(open, t))}
              onToggle={() => toggle(flavorTag(open, t))}
            >
              {t}
            </Chip>
          ))}
        </div>
      )}
      <TagInput
        label="직접 적는 향미"
        placeholder="목록에 없는 향미 (예: 복숭아 아이스티)"
        onAdd={add}
      />
      {tags.length >= MAX_FLAVOR_TAGS && (
        <p className={styles.chipHint} role="status">
          향미는 {MAX_FLAVOR_TAGS}개까지 고를 수 있어요. 더 고르려면 하나를 빼 주세요.
        </p>
      )}
      <TagList
        tags={tags}
        label="고른 향미"
        colorOf={flavorColor}
        onRemove={(t) => onChange(tags.filter((x) => x !== t))}
      />
      {asking && (
        <TasteHelper
          picked={tags}
          onClose={() => setAsking(false)}
          onAdd={(added) => {
            add(added)
            setAsking(false)
          }}
        />
      )}
    </div>
  )
}

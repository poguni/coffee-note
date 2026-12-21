import { useId, useState } from 'react'
import ui from '../../components/ui.module.css'
import styles from './VisitEditPage.module.css'

/** 글자를 적어 태그로 더하는 입력란 (품종 직접 입력, 로스터 컵 노트, 직접 입력 향미). 쉼표로 여러 개를 한 번에 */
export function TagInput({
  label,
  placeholder,
  onAdd,
  max = 30,
}: {
  label: string
  placeholder?: string
  onAdd: (tags: string[]) => void
  max?: number
}) {
  const id = useId()
  const [value, setValue] = useState('')
  function add() {
    const tags = [
      ...new Set(
        value
          .split(/[,，、]/)
          .map((t) => t.trim().slice(0, max))
          .filter(Boolean),
      ),
    ]
    if (tags.length) onAdd(tags)
    setValue('')
  }
  return (
    <div className={styles.tagInput}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        className={ui.input}
        value={value}
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          // 한글 조합 중 Enter는 글자 확정이므로 건너뜁니다
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            add()
          }
        }}
      />
      <button
        type="button"
        className={ui.btnSecondary}
        onClick={add}
        aria-label={`${label} 더하기`}
      >
        더하기
      </button>
    </div>
  )
}

/** 고른 태그 목록 (✕로 빼기) */
export function TagList({
  tags,
  label,
  onRemove,
  colorOf,
}: {
  tags: string[]
  label: string
  onRemove: (tag: string) => void
  colorOf?: (tag: string) => string
}) {
  if (!tags.length) return null
  return (
    <ul className={styles.tagList} aria-label={label}>
      {tags.map((t) => (
        <li
          key={t}
          className={styles.tag}
          style={colorOf ? { background: colorOf(t), color: '#2a1c14' } : undefined}
        >
          {t}
          <button type="button" aria-label={`${t} 빼기`} onClick={() => onRemove(t)}>
            ✕
          </button>
        </li>
      ))}
    </ul>
  )
}

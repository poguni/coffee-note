import type { ReactNode } from 'react'
import { helpForTerm, type HelpContent } from '../../components/HelpSheet/help'
import { TermButton } from '../../components/HelpSheet/HelpSheet'
import { glossaryTerm } from '../../content/glossary'
import { PROCESSES, ROAST_LEVELS } from '../../content/options'
import type { Bean } from '../record/types'
import styles from './DrinkDetailSections.module.css'

/** 열어 둔 도움말 */
export interface OpenHelp {
  key: string
  content: HelpContent
  current: number | null
}

function Term({
  id,
  label,
  onOpen,
}: {
  id?: string
  label: string
  onOpen: (o: OpenHelp) => void
}) {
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

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

/** 원두 정보 목록 (한 잔 상세·원두 상세). 용어를 누르면 도움말을 엽니다 */
export function BeanFacts({ bean, onOpen }: { bean: Bean; onOpen: (o: OpenHelp) => void }) {
  const process = PROCESSES.find((p) => p.id === bean.process)
  const roast = ROAST_LEVELS.find((r) => r.id === bean.roast_level)
  return (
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
            onOpen={onOpen}
          />
        </Row>
      )}
      {bean.varieties.length > 0 && <Row label="품종">{bean.varieties.join(', ')}</Row>}
      {process && (
        <Row label="가공 방식">
          <Term id={process.glossary} label={process.label} onOpen={onOpen} />
        </Row>
      )}
      {roast && (
        <Row label="로스팅">
          <Term id="roast_level" label={roast.label} onOpen={onOpen} />
        </Row>
      )}
      {bean.roaster_notes.length > 0 && (
        <Row label="컵 노트">
          <Term id="cup_notes" label={bean.roaster_notes.join(', ')} onOpen={onOpen} />
        </Row>
      )}
    </dl>
  )
}

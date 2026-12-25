import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useParams } from 'react-router'
import { IntensityMeter } from '../../components/IntensityMeter/IntensityMeter'
import ui from '../../components/ui.module.css'
import {
  GLOSSARY,
  GLOSSARY_CATEGORIES,
  glossaryTerm,
  searchGlossary,
  type GlossaryCategory,
  type GlossaryTerm,
} from '../../content/glossary'
import { useAuth } from '../auth/AuthContext'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useTheme } from '../../theme/ThemeContext'
import { frequentTerms, useCountHelp, useHelpCounts } from './helpCounts'
import { MyNote } from './MyNote'
import styles from './GlossaryPage.module.css'

type Tab = GlossaryCategory | 'all'
const TABS: Tab[] = ['all', 'taste', 'bean', 'brew', 'shop']
const tabLabel = (t: Tab) => (t === 'all' ? '전체' : GLOSSARY_CATEGORIES[t])

/**
 * 용어 사전 (/glossary, PRD H-04, 구현 계획 2-9): 분류 탭(개수) · 한·영·일 검색 · 카드 목록 + 상세.
 * 데스크톱은 목록 옆에 상세를, 모바일은 목록 → 상세(/glossary/:id) 화면으로 보여 줍니다.
 * C 테마에서는 화면 이름이 "커피 회화집"입니다 (화면 낭독기에는 같은 이름 "용어 사전"을 함께 알림).
 */
export function GlossaryPage() {
  const { id } = useParams()
  const { theme } = useTheme()
  const desktop = useMediaQuery('(min-width: 1024px)')
  const term = id ? glossaryTerm(id) : undefined
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<Tab>('all')
  const searchId = useId()
  const listId = useId()
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})

  const { user } = useAuth()
  const frequent = frequentTerms(useHelpCounts(user?.id).data ?? {})

  const list = searchGlossary(query, tab)
  const counts = Object.fromEntries(TABS.map((t) => [t, searchGlossary(query, t).length]))
  const title = theme === 'kissaten' ? '커피 회화집' : '용어 사전'

  // 모바일에서 용어를 고르면 상세 화면만 보여 줍니다
  if (id && !desktop) {
    return term ? (
      <div className={styles.mobileDetail}>
        <Link to="/glossary" className={styles.back}>
          ← {title}
        </Link>
        <TermDetail term={term} headingLevel={1} />
      </div>
    ) : (
      <NotFound title={title} />
    )
  }

  function onTabKey(e: KeyboardEvent, current: Tab) {
    const i = TABS.indexOf(current)
    const next =
      e.key === 'ArrowRight'
        ? TABS[(i + 1) % TABS.length]
        : e.key === 'ArrowLeft'
          ? TABS[(i - 1 + TABS.length) % TABS.length]
          : e.key === 'Home'
            ? TABS[0]
            : e.key === 'End'
              ? TABS[TABS.length - 1]
              : null
    if (!next) return
    e.preventDefault()
    setTab(next)
    tabRefs.current[next]?.focus()
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>
            {theme === 'lab'
              ? `GLOSSARY · ${GLOSSARY.length} TERMS`
              : `커피 용어 ${GLOSSARY.length}개`}
          </p>
          <h1
            className={styles.title}
            aria-label={theme === 'kissaten' ? `${title} (용어 사전)` : undefined}
          >
            {title}
          </h1>
        </div>
        <div className={styles.search}>
          <label htmlFor={searchId} className="sr-only">
            용어 검색 (한국어·영어·일본어)
          </label>
          <input
            id={searchId}
            type="search"
            className={styles.searchInput}
            value={query}
            placeholder="바디, natural, ネルドリップ…"
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className={styles.count} aria-live="polite">
            {list.length}개
          </span>
        </div>
      </header>

      {frequent.length > 0 && !query.trim() && (
        <nav className={styles.frequent} aria-label="자주 열어 본 용어">
          <span className={styles.frequentLabel} aria-hidden="true">
            자주 열어 본 용어
          </span>
          {frequent.map((t) => (
            <Link key={t.id} to={`/glossary/${t.id}`} className={styles.relatedBtn}>
              {t.ko}
            </Link>
          ))}
        </nav>
      )}

      <div className={styles.tabs} role="tablist" aria-label="분류">
        {TABS.map((t) => (
          <button
            key={t}
            ref={(el) => {
              tabRefs.current[t] = el
            }}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={tab === t}
            aria-controls={listId}
            tabIndex={tab === t ? 0 : -1}
            data-category={t}
            onClick={() => setTab(t)}
            onKeyDown={(e) => onTabKey(e, t)}
          >
            {tabLabel(t)} <span className={styles.tabCount}>{counts[t]}</span>
          </button>
        ))}
      </div>

      <div className={styles.layout}>
        <div
          id={listId}
          role="tabpanel"
          aria-label={`${tabLabel(tab)} 용어`}
          className={styles.listPanel}
        >
          {list.length === 0 ? (
            <p className={ui.notice}>
              ‘{query}’에 맞는 용어가 없어요. 다른 말로 찾아보거나 분류를 ‘전체’로 바꿔 보세요.
            </p>
          ) : (
            <ul className={styles.cards}>
              {list.map((t) => (
                <li key={t.id}>
                  <Link
                    to={`/glossary/${t.id}`}
                    className={styles.card}
                    data-category={t.category}
                    aria-current={desktop && term?.id === t.id ? 'true' : undefined}
                  >
                    <span className={styles.cardName}>{t.ko}</span>
                    <span className={styles.cardAlt}>
                      {t.en} · <span lang="ja">{t.ja}</span>
                    </span>
                    <span className={styles.cardMean}>{t.summary}</span>
                    <span className={styles.cardCat}>{GLOSSARY_CATEGORIES[t.category]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        {desktop && (
          <aside className={styles.side} aria-label="용어 상세">
            {term ? (
              <TermDetail term={term} headingLevel={2} />
            ) : id ? (
              <p className={ui.notice}>그런 용어는 없어요.</p>
            ) : (
              <p className={ui.notice}>
                왼쪽에서 용어를 고르면 뜻과 단계 기준, 헷갈리기 쉬운 점을 보여 드려요.
              </p>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}

function NotFound({ title }: { title: string }) {
  return (
    <section className={ui.panel}>
      <h1>그런 용어는 없어요</h1>
      <Link to="/glossary" className={ui.btnSecondary}>
        {title}으로 돌아가기
      </Link>
    </section>
  )
}

/** 용어 상세: 뜻 · 이렇게 느껴 보세요 · 단계 기준 · 헷갈리기 쉬운 점 · 관련 용어 · 일본 카페 문장 */
function TermDetail({ term, headingLevel }: { term: GlossaryTerm; headingLevel: 1 | 2 }) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  const Sub = headingLevel === 1 ? 'h2' : 'h3'
  useCountHelp(term.id)
  return (
    <article
      className={styles.detail}
      data-category={term.category}
      aria-labelledby={`term-${term.id}`}
    >
      <p className={styles.detailCat}>{GLOSSARY_CATEGORIES[term.category]}</p>
      <Heading id={`term-${term.id}`} className={styles.detailName}>
        {term.ko}
      </Heading>
      <p className={styles.detailAlt}>
        {term.en} · <span lang="ja">{term.ja}</span>
      </p>
      <p className={styles.detailMean}>{term.summary}</p>

      <Sub className={styles.detailLabel}>이렇게 느껴 보세요</Sub>
      <p>{term.howTo}</p>

      {term.levels && (
        <>
          <Sub className={styles.detailLabel}>단계 기준</Sub>
          <ol className={styles.levels}>
            {term.levels.map((text, i) => (
              <li key={i}>
                <IntensityMeter value={i + 1} label={term.ko} levels={term.levels!} />
                <span aria-hidden="true">
                  {i + 1} · {text}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}

      <Sub className={styles.detailLabel}>헷갈리기 쉬운 점</Sub>
      <p>{term.pitfalls}</p>

      <MyNote termId={term.id}>
        {(text) => (
          <>
            <Sub className={styles.detailLabel}>내 기록에서는</Sub>
            <p>{text}</p>
          </>
        )}
      </MyNote>

      {term.related.length > 0 && (
        <>
          <Sub className={styles.detailLabel}>관련 용어</Sub>
          <div className={styles.related}>
            {term.related.map((r) => {
              const t = glossaryTerm(r)!
              return (
                <Link key={r} to={`/glossary/${r}`} className={styles.relatedBtn}>
                  {t.ko}
                </Link>
              )
            })}
          </div>
        </>
      )}

      {term.jpPhrase && (
        <div className={styles.phrase}>
          <Sub className={styles.detailLabel}>일본 카페에서</Sub>
          <p lang="ja" className={styles.ja}>
            {term.jpPhrase.ja}
          </p>
          <p className={styles.read}>[{term.jpPhrase.read}]</p>
          <p>{term.jpPhrase.ko}</p>
        </div>
      )}
    </article>
  )
}

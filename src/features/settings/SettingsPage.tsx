import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import ui from '../../components/ui.module.css'
import { supabase } from '../../lib/supabase'
import { COUNTRIES, COUNTRY_LABELS, useSaveSettings, useSettings } from './api'
import styles from './SettingsPage.module.css'
import { ThemePicker } from './ThemePicker'

/** 설정 (/settings): 디자인 테마, 입문 모드, 기본 국가, 로그아웃 (PRD 8장) */
export function SettingsPage() {
  const { user } = useAuth()
  const { data: settings, isPending, isError } = useSettings()
  const save = useSaveSettings(user?.id)
  const [logoutError, setLogoutError] = useState(false)

  // 이 기기의 커피 노트에서만 로그아웃합니다 (scope: 'local'). 다른 기기와 여행 수첩은 그대로 둡니다.
  async function logout() {
    setLogoutError(false)
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) setLogoutError(true)
  }

  return (
    <>
      <h1 className={styles.pageTitle}>설정</h1>

      <section className={`${ui.panel} ${styles.section}`} aria-labelledby="theme-title">
        <h2 id="theme-title" className={styles.sectionTitle}>
          디자인 테마
        </h2>
        <p className={styles.help}>고르면 바로 바뀌고, 다른 기기에서도 같은 테마로 보여요.</p>
        <ThemePicker />
      </section>

      <section className={`${ui.panel} ${styles.section}`} aria-labelledby="pref-title">
        <h2 id="pref-title" className={styles.sectionTitle}>
          기록 도우미
        </h2>
        {isPending && <p role="status">설정을 불러오는 중…</p>}
        {isError && (
          <p className={ui.alert} role="alert">
            설정을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
          </p>
        )}
        {settings && (
          <>
            <div className={styles.row}>
              <div>
                <span className={styles.rowTitle} id="beginner-label">
                  입문 모드
                </span>
                <p className={styles.help} id="beginner-help">
                  켜면 평가 항목 아래에 한 줄 힌트와 단계 설명을 늘 보여 주고, 끄면 ⓘ만 남겨요.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.beginnerMode}
                aria-labelledby="beginner-label"
                aria-describedby="beginner-help"
                aria-disabled={save.isPending}
                className={styles.switch}
                onClick={() => {
                  // 앞 저장이 끝나기 전에 또 누르면 되돌리기가 꼬이므로 기다립니다
                  if (!save.isPending) save.mutate({ beginner_mode: !settings.beginnerMode })
                }}
              >
                <span className={styles.switchText}>{settings.beginnerMode ? '켜짐' : '꺼짐'}</span>
              </button>
            </div>

            <fieldset className={styles.row}>
              <legend className={`${styles.rowTitle} ${styles.legend}`}>기본 국가</legend>
              <p className={styles.help}>매장을 찾을 때 먼저 고르는 나라예요.</p>
              <div className={styles.segment}>
                {COUNTRIES.map((c) => (
                  <label key={c} className={styles.segmentItem}>
                    <input
                      type="radio"
                      name="default-country"
                      value={c}
                      checked={settings.defaultCountry === c}
                      disabled={save.isPending}
                      onChange={() => save.mutate({ default_country: c })}
                    />
                    <span>{COUNTRY_LABELS[c]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {save.isError && (
              <p className={ui.alert} role="alert">
                저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.
              </p>
            )}
          </>
        )}
      </section>

      <section className={`${ui.panel} ${styles.section}`} aria-labelledby="account-title">
        <h2 id="account-title" className={styles.sectionTitle}>
          계정
        </h2>
        <p className={styles.help}>
          {user?.email} · 여행 수첩과 같은 계정이에요. 로그아웃하면 이 기기의 커피 노트에서만
          로그아웃되고, 다른 기기와 여행 수첩은 그대로예요.
        </p>
        <button type="button" className={ui.btnSecondary} onClick={logout}>
          로그아웃
        </button>
        {logoutError && (
          <p className={ui.alert} role="alert">
            로그아웃하지 못했어요. 잠시 뒤에 다시 시도해 주세요.
          </p>
        )}
      </section>
    </>
  )
}

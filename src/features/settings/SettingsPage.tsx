import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import ui from '../../components/ui.module.css'
import { clearDrafts } from '../../lib/drafts'
import { PHOTO_QUALITIES, type PhotoQuality } from '../../lib/photo'
import { supabase } from '../../lib/supabase'
import { COUNTRIES, COUNTRY_LABELS, useSaveSettings, useSettings } from './api'
import { HereCountryRow } from './HereCountryRow'
import styles from './SettingsPage.module.css'
import { ExportSection } from '../export/ExportSection'
import { RestoreSection } from '../export/RestoreSection'
import { AiSection } from '../recommend/AiSection'
import { TastingGuide } from '../guide/TastingGuide'
import { ThemePicker } from './ThemePicker'

/** 사진 화질 선택지 (lib/photo.ts PHOTO_QUALITY_SPECS와 같은 값). 크기는 4000×3000 사진 기준 */
const QUALITY_OPTIONS: Record<PhotoQuality, { label: string; detail: string }> = {
  standard: { label: '기본', detail: '긴 변 1600px (1600×1200) · 장당 약 0.5MB 이하' },
  medium: { label: '중간', detail: '긴 변 2000px (2000×1500) · 장당 약 1MB 이하' },
  original: {
    label: '원본',
    detail:
      '줄이지 않고 찍은 그대로 (4000×3000, 기기에 따라 더 큼) · 장당 약 3~10MB · 기록 상세 화면에서 이 크기 그대로 내려받고, 사진 파일에 촬영 정보(위치 포함)가 남아요',
  },
}

/** 설정 (/settings): 디자인 테마, 입문 모드, 기본 국가, 현재 위치로 나라 고르기, 사진 화질, 데이터 내보내기, 로그아웃, 앱 정보 (PRD 8장, 구현 계획 4-6) */
export function SettingsPage() {
  const { user } = useAuth()
  const { data: settings, isPending, isError } = useSettings()
  const save = useSaveSettings(user?.id)
  const [guide, setGuide] = useState(false)
  const [logoutError, setLogoutError] = useState(false)

  // 이 기기의 커피 노트에서만 로그아웃합니다 (scope: 'local'). 다른 기기와 여행 수첩은 그대로 둡니다.
  async function logout() {
    setLogoutError(false)
    // 이 기기에 저장해 둔 사진과 쓰던 기록을 먼저 지웁니다. AI 키는 AuthProvider가 지웁니다 (같이 쓰는 기기에서 다음 사람이 보거나 쓰지 않게)
    // 이 기기의 로그인은 서버 응답과 상관없이 바로 풀려, 로그아웃한 뒤에 지우면 남을 수 있습니다
    await clearDrafts()
    await window.caches?.delete('cn-photos').catch(() => false)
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
            {save.isError && save.variables?.photo_quality === undefined && (
              <p className={ui.alert} role="alert">
                저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.
              </p>
            )}
          </>
        )}
        <HereCountryRow />
        <div className={styles.row}>
          <div>
            <span className={styles.rowTitle}>첫 시음 가이드</span>
            <p className={styles.help}>커피를 맛보는 5단계를 카드로 보여 줘요.</p>
          </div>
          <button
            type="button"
            className={ui.btnSecondary}
            aria-haspopup="dialog"
            onClick={() => setGuide(true)}
          >
            가이드 보기
          </button>
        </div>
        {guide && <TastingGuide onClose={() => setGuide(false)} />}
      </section>

      {settings && (
        <section className={`${ui.panel} ${styles.section}`} aria-labelledby="photo-title">
          <h2 id="photo-title" className={styles.sectionTitle}>
            사진 화질
          </h2>
          <p className={styles.help} id="photo-help">
            앞으로 추가하는 커피·매장 사진을 어떤 크기로 저장할지 골라요. 이미 저장한 사진은
            그대로예요. 화질이 높을수록 여행 수첩과 함께 쓰는 무료 저장 공간을 빨리 써요. 목록과
            지도에 보이는 작은 사진은 어느 화질이든 같아요.
          </p>
          <fieldset className={styles.qualityList} aria-describedby="photo-help">
            <legend className={styles.srOnly}>사진 화질</legend>
            {PHOTO_QUALITIES.map((q) => (
              <label key={q} className={styles.qualityItem}>
                <input
                  type="radio"
                  name="photo-quality"
                  value={q}
                  checked={settings.photoQuality === q}
                  disabled={save.isPending}
                  onChange={() => save.mutate({ photo_quality: q })}
                />
                <span>
                  <span className={styles.rowTitle}>
                    {QUALITY_OPTIONS[q].label}
                    {q === 'standard' && <span className={styles.qualityTag}>추천</span>}
                  </span>
                  <span className={styles.qualityDetail}>{QUALITY_OPTIONS[q].detail}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {save.isError && save.variables?.photo_quality !== undefined && (
            <p className={ui.alert} role="alert">
              저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요.
            </p>
          )}
        </section>
      )}

      {user && <AiSection key={user.id} userId={user.id} />}

      {user && <ExportSection userId={user.id} />}

      {user && <RestoreSection userId={user.id} />}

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

      <section className={`${ui.panel} ${styles.section}`} aria-labelledby="about-title">
        <h2 id="about-title" className={styles.sectionTitle}>
          앱 정보
        </h2>
        <dl className={styles.about}>
          <dt>버전</dt>
          <dd>커피 노트 {__APP_VERSION__}</dd>
          <dt>지도</dt>
          <dd>한국 카카오맵, 일본·전체 구글 지도</dd>
          <dt>매장 찾기</dt>
          <dd>한국 카카오 장소 검색, 일본 구글 장소 검색</dd>
          <dt>구글 장소 정보</dt>
          <dd>약관에 따라 주소는 저장하지 않고 볼 때 불러오며, 좌표는 30일 안에 다시 받아요.</dd>
        </dl>
      </section>
    </>
  )
}

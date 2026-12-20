import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DEFAULT_PHOTO_QUALITY, isPhotoQuality, type PhotoQuality } from '../../lib/photo'
import { supabase } from '../../lib/supabase'
import { DEFAULT_THEME, isTheme, type Theme } from '../../theme/themes'

/** 기본 국가: 매장 찾기와 지도에서 먼저 고르는 나라 */
export const COUNTRIES = ['KR', 'JP'] as const
export type Country = (typeof COUNTRIES)[number]
export const COUNTRY_LABELS: Record<Country, string> = { KR: '한국', JP: '일본' }

export interface Settings {
  theme: Theme
  beginnerMode: boolean
  defaultCountry: Country
  /** 사진을 저장할 때의 화질 (기본·중간·원본) */
  photoQuality: PhotoQuality
}

export const DEFAULT_SETTINGS: Settings = {
  theme: DEFAULT_THEME,
  beginnerMode: true,
  defaultCountry: 'KR',
  photoQuality: DEFAULT_PHOTO_QUALITY,
}

type SettingsRow = {
  theme: string
  beginner_mode: boolean
  default_country: string
  photo_quality?: string
}

/** DB 행 → 앱 설정. 모르는 값은 기본값으로 바꿉니다. */
export function toSettings(row: SettingsRow | null): Settings {
  if (!row) return DEFAULT_SETTINGS
  return {
    theme: isTheme(row.theme) ? row.theme : DEFAULT_THEME,
    beginnerMode: row.beginner_mode,
    defaultCountry: (COUNTRIES as readonly string[]).includes(row.default_country)
      ? (row.default_country as Country)
      : 'KR',
    photoQuality: isPhotoQuality(row.photo_quality) ? row.photo_quality : DEFAULT_PHOTO_QUALITY,
  }
}

const COLUMNS = 'theme, beginner_mode, default_country, photo_quality'
export const settingsKey = ['settings'] as const

export async function fetchSettings(): Promise<Settings> {
  const { data, error } = await supabase.from('cn_settings').select(COLUMNS).maybeSingle()
  if (error) throw error
  return toSettings(data)
}

/**
 * 이 사용자의 설정 행을 읽습니다. 처음 로그인했다면 지금 이 기기에서 쓰는 테마로 행을 만듭니다.
 * 돌려주는 값은 계정에 저장된 설정입니다.
 */
export async function ensureSettings(localTheme: Theme): Promise<Settings> {
  const { data, error } = await supabase.from('cn_settings').select(COLUMNS).maybeSingle()
  if (error) throw error
  if (data) return toSettings(data)

  // 두 기기에서 동시에 처음 로그인해도 행이 하나만 생기도록 겹치면 무시합니다
  const { error: insertError } = await supabase
    .from('cn_settings')
    .upsert({ theme: localTheme }, { onConflict: 'user_id', ignoreDuplicates: true })
  if (insertError) throw insertError
  // 다른 기기가 먼저 행을 만들었을 수 있으므로 저장된 값을 다시 읽어 서버 값을 따릅니다 (DESIGN.md 3.1)
  return fetchSettings()
}

export function useSettings() {
  return useQuery({ queryKey: settingsKey, queryFn: fetchSettings })
}

type SettingsPatch = Partial<{
  theme: Theme
  beginner_mode: boolean
  default_country: Country
  photo_quality: PhotoQuality
}>

/** 설정 저장. 첫 로그인 때 행을 만들지 못했어도 저장이 사라지지 않도록 upsert로 씁니다. */
export async function saveSettings(userId: string, patch: SettingsPatch): Promise<void> {
  const { error } = await supabase
    .from('cn_settings')
    .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
  if (error) throw error
}

/** 입문 모드·기본 국가·사진 화질 저장. 화면에는 바로 반영하고, 실패하면 되돌립니다. */
export function useSaveSettings(userId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: SettingsPatch) => {
      if (!userId) throw new Error('로그인이 필요해요')
      return saveSettings(userId, patch)
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: settingsKey })
      const before = qc.getQueryData<Settings>(settingsKey)
      if (before) {
        qc.setQueryData<Settings>(settingsKey, {
          ...before,
          ...(patch.beginner_mode !== undefined && { beginnerMode: patch.beginner_mode }),
          ...(patch.default_country !== undefined && { defaultCountry: patch.default_country }),
          ...(patch.photo_quality !== undefined && { photoQuality: patch.photo_quality }),
        })
      }
      return { before }
    },
    onError: (_e, _patch, ctx) => {
      if (ctx?.before) qc.setQueryData(settingsKey, ctx.before)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: settingsKey }),
  })
}

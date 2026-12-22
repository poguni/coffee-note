import { describe, expect, test, vi } from 'vitest'

// 이 테스트는 DB를 부르지 않으므로 Supabase 클라이언트를 빈 것으로 바꿉니다
vi.mock('../../lib/supabase', () => ({ supabase: {} }))
const { DEFAULT_SETTINGS, toSettings } = await import('./api')

describe('toSettings', () => {
  test('행이 없으면 기본 설정 (로스터리, 입문 모드 켜짐, 한국)', () => {
    expect(toSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS).toEqual({
      theme: 'roastery',
      beginnerMode: true,
      defaultCountry: 'KR',
      photoQuality: 'standard',
      lastMapTab: null,
    })
  })

  test('DB 값을 앱 설정으로 바꾼다', () => {
    expect(
      toSettings({
        theme: 'kissaten',
        beginner_mode: false,
        default_country: 'JP',
        photo_quality: 'original',
        last_map_tab: 'jp',
      }),
    ).toEqual({
      theme: 'kissaten',
      beginnerMode: false,
      defaultCountry: 'JP',
      photoQuality: 'original',
      lastMapTab: 'jp',
    })
  })

  test('모르는 테마·국가·화질은 기본값으로', () => {
    const s = toSettings({
      theme: 'paper',
      beginner_mode: true,
      default_country: 'TW',
      photo_quality: 'ultra',
      last_map_tab: 'tw',
    })
    expect(s.theme).toBe('roastery')
    expect(s.lastMapTab).toBeNull()
    expect(s.defaultCountry).toBe('KR')
    expect(s.photoQuality).toBe('standard')
    expect(
      toSettings({ theme: 'lab', beginner_mode: true, default_country: 'KR' }).photoQuality,
    ).toBe('standard')
  })
})

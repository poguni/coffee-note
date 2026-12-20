import { beforeEach, describe, expect, test } from 'vitest'
import { fontHref } from './fonts'
import { DEFAULT_THEME, THEME_STORAGE_KEY, isTheme, readStoredTheme } from './themes'

describe('테마 값', () => {
  beforeEach(() => localStorage.clear())

  test('세 테마만 받는다', () => {
    expect(isTheme('roastery')).toBe(true)
    expect(isTheme('lab')).toBe(true)
    expect(isTheme('kissaten')).toBe(true)
    expect(isTheme('paper')).toBe(false)
    expect(isTheme(null)).toBe(false)
  })

  test('저장된 값이 없거나 잘못되었으면 기본 테마(roastery)', () => {
    expect(readStoredTheme()).toBe(DEFAULT_THEME)
    localStorage.setItem(THEME_STORAGE_KEY, 'paper')
    expect(readStoredTheme()).toBe('roastery')
    localStorage.setItem(THEME_STORAGE_KEY, 'kissaten')
    expect(readStoredTheme()).toBe('kissaten')
  })

  test('테마마다 그 테마의 글꼴만 부른다 (DESIGN.md 3.2)', () => {
    expect(fontHref('roastery')).toContain('Gowun+Batang')
    expect(fontHref('roastery')).not.toContain('Hahmlet')
    expect(fontHref('lab')).toContain('IBM+Plex+Mono')
    expect(fontHref('kissaten')).toContain('Noto+Serif+JP')
    expect(fontHref('kissaten')).toContain('display=swap')
  })
})

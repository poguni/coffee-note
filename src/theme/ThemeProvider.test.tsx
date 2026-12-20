import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ThemePicker } from '../features/settings/ThemePicker'
import { useTheme } from './ThemeContext'
import { ThemeProvider } from './ThemeProvider'
import { THEME_STORAGE_KEY } from './themes'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  document.head.querySelectorAll('link[data-font-theme]').forEach((l) => l.remove())
})

describe('테마 전환 (DESIGN.md 3.1, 10장)', () => {
  test('저장된 테마가 없으면 로스터리 크래프트가 선택되어 있다', () => {
    render(
      <ThemeProvider>
        <ThemePicker />
      </ThemeProvider>,
    )
    expect(screen.getByRole('radio', { name: /로스터리 크래프트/ })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByRole('radio', { name: /브루 랩 노트/ })).toHaveAttribute(
      'aria-checked',
      'false',
    )
  })

  test('카드를 누르면 새로 고침 없이 data-theme, 저장값, 선택 상태가 바뀐다', async () => {
    render(
      <ThemeProvider>
        <ThemePicker />
      </ThemeProvider>,
    )
    await userEvent.click(screen.getByRole('radio', { name: /킷사텐 패스포트/ }))
    expect(document.documentElement.dataset.theme).toBe('kissaten')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('kissaten')
    expect(screen.getByRole('radio', { name: /킷사텐 패스포트/ })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  test('사용자가 고른 테마만 계정 저장 쪽에 알리고, 계정 값을 불러올 때는 알리지 않는다', async () => {
    const saved = vi.fn()
    function Probe() {
      const { onUserChange, syncTheme } = useTheme()
      useEffect(() => onUserChange(saved), [onUserChange])
      return (
        <button type="button" onClick={() => syncTheme('lab')}>
          계정 값 불러오기
        </button>
      )
    }
    render(
      <ThemeProvider>
        <ThemePicker />
        <Probe />
      </ThemeProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: '계정 값 불러오기' }))
    expect(document.documentElement.dataset.theme).toBe('lab')
    expect(saved).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('radio', { name: /로스터리 크래프트/ }))
    expect(saved).toHaveBeenCalledWith('roastery')
  })

  test('글꼴은 테마마다 한 번만 불러온다', async () => {
    render(
      <ThemeProvider>
        <ThemePicker />
      </ThemeProvider>,
    )
    await userEvent.click(screen.getByRole('radio', { name: /브루 랩 노트/ }))
    await userEvent.click(screen.getByRole('radio', { name: /브루 랩 노트/ }))
    const links = document.head.querySelectorAll('link[data-font-theme="lab"]')
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute('href')).toContain('IBM+Plex+Mono')
  })
})

describe('테마 카드 키보드 (라디오 그룹)', () => {
  test('Tab으로는 선택된 카드에만 들어오고, 방향키로 고른다', async () => {
    render(
      <ThemeProvider>
        <ThemePicker />
      </ThemeProvider>,
    )
    await userEvent.tab()
    const roastery = screen.getByRole('radio', { name: /로스터리 크래프트/ })
    expect(roastery).toHaveFocus()
    expect(screen.getByRole('radio', { name: /브루 랩 노트/ })).toHaveAttribute('tabindex', '-1')

    await userEvent.keyboard('{ArrowRight}')
    const lab = screen.getByRole('radio', { name: /브루 랩 노트/ })
    expect(lab).toHaveFocus()
    expect(lab).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement.dataset.theme).toBe('lab')

    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(screen.getByRole('radio', { name: /킷사텐 패스포트/ })).toHaveFocus()
  })
})

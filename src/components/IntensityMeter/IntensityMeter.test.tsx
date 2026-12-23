import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthContext } from '../../features/auth/AuthContext'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeAll, describe, expect, test } from 'vitest'
import { evalItem } from '../../content/evalItems'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { HelpButton, HelpSheet } from '../HelpSheet/HelpSheet'
import { helpForItem } from '../HelpSheet/help'
import { IntensityInput, IntensityMeter } from './IntensityMeter'

const body = evalItem('body')

beforeAll(() => {
  // jsdom에는 모달 <dialog>가 없어 열고 닫기만 흉내 냅니다
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})

describe('IntensityMeter', () => {
  test('화면 낭독기에는 "바디 2단계, 진한 차"로 읽힌다', () => {
    render(
      <ThemeProvider>
        <IntensityMeter value={2} label="바디" levels={body.levels} />
      </ThemeProvider>,
    )
    expect(screen.getByRole('img', { name: '바디 2단계, 진한 차' })).toBeInTheDocument()
  })

  test('값이 없으면 "기록 안 함"', () => {
    render(
      <ThemeProvider>
        <IntensityMeter value={null} label="산미" levels={evalItem('acidity').levels} />
      </ThemeProvider>,
    )
    expect(screen.getByRole('img', { name: '산미 기록 안 함' })).toBeInTheDocument()
  })
})

function Input({ start = null }: { start?: number | null }) {
  const [value, setValue] = useState<number | null>(start)
  return (
    <ThemeProvider>
      <IntensityInput value={value} label="바디" levels={body.levels} onChange={setValue} />
      <output>{value ?? '없음'}</output>
    </ThemeProvider>
  )
}

describe('IntensityInput', () => {
  test('누르면 그 단계, 같은 단계를 다시 누르면 비운다', async () => {
    render(<Input />)
    const group = screen.getByRole('radiogroup', { name: '바디' })
    expect(group).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: '3단계, 저지방 우유' }))
    expect(screen.getByRole('radio', { name: '3단계, 저지방 우유' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: '3단계, 저지방 우유' }))
    expect(screen.getByText('없음')).toBeInTheDocument()
  })

  test('방향키로 단계를 바꾸고, 초점이 따라간다 (Tab으로는 한 칸만)', async () => {
    render(<Input start={2} />)
    const radios = screen.getAllByRole('radio')
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1, -1])
    radios[1].focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: '3단계, 저지방 우유' })).toHaveFocus()
    expect(screen.getByText('3')).toBeInTheDocument()
    await userEvent.keyboard('{End}')
    expect(screen.getByText('5')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('5')).toBeInTheDocument()
    await userEvent.keyboard('{Home}{ArrowLeft}')
    expect(screen.getByText('1')).toBeInTheDocument()
  })
})

function WithHelp() {
  const [open, setOpen] = useState(false)
  return (
    // 로그인하지 않은 상태: 본 횟수와 내 기록 없이 용어 설명만 보입니다
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={{ loading: false, session: null, user: null }}>
        <ThemeProvider>
          <HelpButton label="바디" open={open} onClick={() => setOpen(true)} />
          {open && (
            <HelpSheet content={helpForItem(body)} current={2} onClose={() => setOpen(false)} />
          )}
        </ThemeProvider>
      </AuthContext>
    </QueryClientProvider>
  )
}

describe('HelpSheet', () => {
  test('열면 제목에 초점, 현재 단계 강조, 닫으면 ⓘ로 초점이 돌아간다', async () => {
    render(<WithHelp />)
    const button = screen.getByRole('button', { name: '바디 도움말 열기' })
    await userEvent.click(button)
    const sheet = screen.getByRole('dialog', { name: '바디 도움말' })
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus()
    const current = sheet.querySelector('[aria-current="true"]')
    expect(current).toHaveTextContent('진한 차')
    await userEvent.click(screen.getByRole('button', { name: '도움말 닫기' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
  })

  test('관련 용어를 누르면 시트 안에서 그 용어로 바뀌고 돌아올 수 있다', async () => {
    render(<WithHelp />)
    await userEvent.click(screen.getByRole('button', { name: '바디 도움말 열기' }))
    await userEvent.click(screen.getByRole('button', { name: '넬드립' }))
    expect(screen.getByRole('dialog', { name: '넬드립 도움말' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: /바디 도움말로 돌아가기/ }))
    expect(screen.getByRole('dialog', { name: '바디 도움말' })).toBeInTheDocument()
  })

  test('일본 카페 문장이 있으면 보여 준다 (바디)', async () => {
    render(<WithHelp />)
    await userEvent.click(screen.getByRole('button', { name: '바디 도움말 열기' }))
    expect(screen.getByText('軽めのコーヒーはありますか？')).toHaveAttribute('lang', 'ja')
  })
})

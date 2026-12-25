import { expect, test } from 'vitest'
import { priceText, type Purchase, purchaseTotals, toInput, toValues } from './api'

const make = (over: Partial<Purchase> = {}): Purchase => ({
  id: 'p1',
  name: '구지 함벨라',
  purchased_on: '2026-12-14',
  price: 18000,
  currency: 'KRW',
  weight_g: 200,
  roasted_on: null,
  memo: null,
  cafe: { id: 'c1', name: '모노', name_alias: null, country: 'KR' },
  ...over,
})

test('구매 값: 빈 칸은 비우고, 통화는 매장 나라를 따르며, 고칠 때 값이 그대로 돌아온다', () => {
  const empty = { ...toInput(null), name: ' 구지 ', purchasedOn: '2026-12-14' }
  expect(toValues(empty, 'JP')).toEqual({
    name: '구지',
    purchased_on: '2026-12-14',
    price: null,
    currency: null,
    weight_g: null,
    roasted_on: null,
    memo: null,
  })
  expect(toValues({ ...empty, price: '0', weight: '0' }, 'JP')).toMatchObject({
    price: 0,
    currency: 'JPY',
    weight_g: null,
  })
  const saved = make({ roasted_on: '2026-12-10', memo: '핸드드립용' })
  const { id: _id, cafe: _cafe, ...values } = saved
  void _id
  void _cafe
  expect(toValues(toInput(saved), 'KR')).toEqual(values)
})

test('구매 표시: 가격과 용량을 모두 적으면 100g 가격도 보여 준다', () => {
  expect(priceText(make())).toBe('18,000원 · 200g · 100g에 9,000원')
  expect(priceText(make({ price: 1500, currency: 'JPY', weight_g: 100 }))).toBe('1,500엔 · 100g')
  expect(priceText(make({ price: null, currency: null }))).toBe('200g')
  expect(priceText(make({ price: null, currency: null, weight_g: null }))).toBe('')
})

test('구매 합계: 원과 엔을 따로 더하고 가격이 없는 것은 뺀다', () => {
  expect(
    purchaseTotals([make(), make({ price: 2000 }), make({ price: 1500, currency: 'JPY' })]),
  ).toEqual([
    { code: 'KRW', text: '20,000원' },
    { code: 'JPY', text: '1,500엔' },
  ])
  expect(purchaseTotals([make({ price: null, currency: null })])).toEqual([])
})

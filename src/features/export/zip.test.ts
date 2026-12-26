// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { crc32, isZip, unzip, zip } from './zip'

const bytes = (...values: number[]) => new Uint8Array(values)
const make = () =>
  zip([
    { name: 'coffee-note.json', blob: new Blob(['{"메모":"산미"}']) },
    { name: 'photos/v/a.webp', blob: new Blob([bytes(1, 2, 3, 255)]) },
    { name: 'photos/v/빈 파일.webp', blob: new Blob([]) },
  ])

describe('zip', () => {
  it('CRC-32가 표준 값과 같다', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })

  it('묶은 파일을 이름과 내용 그대로 다시 읽는다', async () => {
    const file = await make()
    expect(await isZip(file)).toBe(true)
    const files = await unzip(file)
    expect([...files.keys()]).toEqual([
      'coffee-note.json',
      'photos/v/a.webp',
      'photos/v/빈 파일.webp',
    ])
    expect(new TextDecoder().decode((await files.get('coffee-note.json')!())!)).toBe(
      '{"메모":"산미"}',
    )
    expect(await files.get('photos/v/a.webp')!()).toEqual(bytes(1, 2, 3, 255))
    expect(await files.get('photos/v/빈 파일.webp')!()).toEqual(bytes())
  })

  it('내용이 바뀐 파일은 그 파일만 null로 돌려준다', async () => {
    const data = new Uint8Array(await (await make()).arrayBuffer())
    const at = data.findIndex((b, i) => b === 1 && data[i + 1] === 2 && data[i + 3] === 255)
    data[at] = 9
    const files = await unzip(new Blob([data]))
    expect(await files.get('photos/v/a.webp')!()).toBeNull()
    expect(await files.get('coffee-note.json')!()).not.toBeNull()
  })

  it('잘린 파일은 열지 않고, JSON은 ZIP으로 보지 않는다', async () => {
    const file = await make()
    await expect(unzip(file.slice(0, file.size - 5))).rejects.toThrow()
    await expect(unzip(file.slice(0, 10))).rejects.toThrow()
    expect(await isZip(new Blob(['{"app":"coffee-note"}']))).toBe(false)
    expect(await isZip(new Blob([]))).toBe(false)
  })
})

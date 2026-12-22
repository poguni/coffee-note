import { expect, test } from 'vitest'
import { isStaleChunkError } from './staleChunk'

test('예전 화면 파일을 찾지 못한 오류만 새로 고칠 오류로 본다', () => {
  expect(
    isStaleChunkError(
      new TypeError('Failed to fetch dynamically imported module: /assets/MapPage-abc.js'),
    ),
  ).toBe(true)
  expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true)
  expect(isStaleChunkError(new Error('Cannot read properties of undefined'))).toBe(false)
})

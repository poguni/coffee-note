import { describe, expect, test } from 'vitest'
import { exifSegment, SEOUL_CAFE_EXIF } from '../test/exifJpeg'
import { readExif, toPhotoExif } from './exif'

describe('사진 EXIF 읽기', () => {
  test('카메라·촬영 설정·시각·위치를 읽어 DB에 넣을 모양으로 만든다', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, ...exifSegment(SEOUL_CAFE_EXIF), 0xff, 0xd9])
    const r = await readExif(jpeg.buffer)
    expect(r.exif).toMatchObject({ Make: 'Apple', Model: 'iPhone 15 Pro', ISO: 200, FNumber: 1.78 })
    expect(r.exif.ExposureTime).toBeCloseTo(1 / 60)
    expect(r.lat).toBeCloseTo(37.5726, 3)
    expect(r.lng).toBeCloseTo(126.9815, 3)
    expect(r.taken_at).toMatch(/^2026-12-20T/)
    expect(() => JSON.stringify(r.exif)).not.toThrow()
  })

  test('EXIF가 없는 사진도 올리기를 막지 않는다', async () => {
    expect(await readExif(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer)).toEqual({
      exif: {},
      taken_at: null,
      lat: null,
      lng: null,
    })
  })

  test('바이너리·제조사 데이터는 빼고, 0,0 위치는 비운다', () => {
    const r = toPhotoExif({
      Make: 'Sony\0',
      MakerNote: new Uint8Array(100),
      thumbnail: new Uint8Array(10),
      ExifVersion: new Uint8Array([48, 50]),
      latitude: 0,
      longitude: 0,
      SubjectArea: [1, 2, 3],
    })
    expect(r.exif).toMatchObject({ Make: 'Sony', SubjectArea: [1, 2, 3] })
    expect(Object.keys(r.exif)).not.toEqual(expect.arrayContaining(['MakerNote']))
    expect(r.exif).not.toHaveProperty('thumbnail')
    expect(r.exif).not.toHaveProperty('ExifVersion')
    // 원본 값은 exif에 남기되, 찾기용 lat·lng 열은 0,0을 '위치 없음'으로 비움
    expect(r.lat).toBeNull()
    expect(r.lng).toBeNull()
  })

  test('너무 크면 긴 값부터 뺀다 (DB 16KB 제약)', () => {
    const big: Record<string, unknown> = { Make: 'Apple' }
    for (let i = 0; i < 100; i++) big[`Tag${i}`] = 'x'.repeat(290)
    const r = toPhotoExif(big)
    expect(JSON.stringify(r.exif).length).toBeLessThanOrEqual(12_000)
    expect(r.exif.Make).toBe('Apple')
  })
})

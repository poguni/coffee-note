/**
 * 압축하지 않고 묶기만 하는 ZIP (사진은 이미 압축된 파일이라 더 줄지 않음).
 * 사진을 한꺼번에 메모리에 올리지 않도록 Blob을 그대로 잇고, 읽을 때도 필요한 부분만 잘라 읽습니다.
 */

const LOCAL = 0x04034b50
const CENTRAL = 0x02014b50
const END = 0x06054b50
const LOCAL_SIZE = 30
const CENTRAL_SIZE = 46
const END_SIZE = 22
/** ZIP64를 쓰지 않는 ZIP의 한도 */
const MAX_BYTES = 0xffffffff
const MAX_FILES = 0xffff

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer())

/** ZIP 하나에 담을 수 있는 크기(4GB)를 넘음 */
export class ZipTooBigError extends Error {}

export async function zip(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const now = new Date()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()

  const body: BlobPart[] = []
  const directory: BlobPart[] = []
  let offset = 0
  let directorySize = 0
  for (const { name, blob } of files) {
    const nameBytes = new TextEncoder().encode(name)
    const crc = crc32(await bytesOf(blob))
    // 두 머리글에 똑같이 들어가는 26바이트
    const common = (view: DataView, at: number) => {
      view.setUint16(at, 20, true)
      view.setUint16(at + 2, 0x0800, true) // 이름은 UTF-8
      view.setUint16(at + 6, time, true)
      view.setUint16(at + 8, date, true)
      view.setUint32(at + 10, crc, true)
      view.setUint32(at + 14, blob.size, true)
      view.setUint32(at + 18, blob.size, true)
      view.setUint16(at + 22, nameBytes.length, true)
    }
    const local = new DataView(new ArrayBuffer(LOCAL_SIZE))
    local.setUint32(0, LOCAL, true)
    common(local, 4)
    const central = new DataView(new ArrayBuffer(CENTRAL_SIZE))
    central.setUint32(0, CENTRAL, true)
    central.setUint16(4, 20, true)
    common(central, 6)
    central.setUint32(42, offset, true)

    body.push(local, nameBytes, blob)
    directory.push(central, nameBytes)
    offset += LOCAL_SIZE + nameBytes.length + blob.size
    directorySize += CENTRAL_SIZE + nameBytes.length
    if (offset + directorySize > MAX_BYTES || files.length > MAX_FILES)
      throw new ZipTooBigError('ZIP 하나에 담을 수 있는 크기를 넘었어요')
  }
  const end = new DataView(new ArrayBuffer(END_SIZE))
  end.setUint32(0, END, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, directorySize, true)
  end.setUint32(16, offset, true)
  return new Blob([...body, ...directory, end], { type: 'application/zip' })
}

/** 파일 이름 → 내용을 읽는 함수. 내용이 망가진 파일은 null을 돌려줍니다 */
export type Unzipped = Map<string, () => Promise<Uint8Array<ArrayBuffer> | null>>

export async function isZip(file: Blob): Promise<boolean> {
  const head = await bytesOf(file.slice(0, 4))
  return head.length === 4 && new DataView(head.buffer).getUint32(0, true) === LOCAL
}

/** 위의 zip()으로 만든 파일을 엽니다. 잘렸거나 다른 프로그램이 압축한 파일이면 오류를 던집니다 */
export async function unzip(file: Blob): Promise<Unzipped> {
  const end = new DataView(await file.slice(-END_SIZE).arrayBuffer())
  if (end.getUint32(0, true) !== END) throw new Error('ZIP의 끝을 찾지 못했어요')
  const start = end.getUint32(16, true)
  const directory = await bytesOf(file.slice(start, start + end.getUint32(12, true)))
  const view = new DataView(directory.buffer)
  const files: Unzipped = new Map()
  let at = 0
  for (let i = 0; i < end.getUint16(10, true); i++) {
    if (view.getUint32(at, true) !== CENTRAL || view.getUint16(at + 10, true) !== 0)
      throw new Error('읽을 수 없는 ZIP이에요')
    const crc = view.getUint32(at + 16, true)
    const size = view.getUint32(at + 24, true)
    const nameSize = view.getUint16(at + 28, true)
    const nameAt = at + CENTRAL_SIZE
    const name = new TextDecoder().decode(directory.subarray(nameAt, nameAt + nameSize))
    const from = view.getUint32(at + 42, true) + LOCAL_SIZE + nameSize
    files.set(name, async () => {
      const bytes = await bytesOf(file.slice(from, from + size))
      return bytes.length === size && crc32(bytes) === crc ? bytes : null
    })
    at = nameAt + nameSize + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return files
}

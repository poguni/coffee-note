/** 만든 파일을 기기에 내려받습니다 */
export function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  // 브라우저가 파일을 읽기 시작한 뒤에 놓아 줍니다
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

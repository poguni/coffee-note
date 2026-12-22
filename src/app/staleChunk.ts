/** 예전 화면 파일 때문에 한 번 새로 고쳤다는 표시 (sessionStorage) */
export const CHUNK_RELOADED = 'cn-chunk-reload'

/** 새로 배포한 뒤 예전 화면 파일(이름에 지문이 붙은 파일)을 찾지 못한 오류인지 */
export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(
    message,
  )
}

/**
 * 쓰던 기록의 임시 저장 (PRD R-06, 구현 계획 6-1): 이 기기의 IndexedDB에만 둡니다.
 * 줄여 둔 사진(Blob)도 함께 남기려고 localStorage 대신 IndexedDB를 씁니다.
 * 저장소를 쓸 수 없는 환경(비공개 창 등)에서는 조용히 임시 저장 없이 동작합니다.
 */
const DB_NAME = 'cn-drafts'
const STORE = 'drafts'
/** 이보다 오래된 임시 저장은 지웁니다 */
export const DRAFT_KEEP_MS = 30 * 24 * 60 * 60 * 1000

interface Saved {
  savedAt: number
  data: unknown
}

let opening: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => {
      // 브라우저가 연결을 끊으면(저장 공간 정리 등) 다음에 새로 엽니다
      req.result.onclose = () => (opening = null)
      resolve(req.result)
    }
    req.onerror = () => reject(req.error)
  }).catch((e) => {
    opening = null
    throw e
  })
  return opening
}

/** 한 번의 읽기·쓰기. 부른 순서대로 처리됩니다 (IndexedDB 트랜잭션 순서) */
async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  try {
    const db = await openDb()
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } catch (e) {
    console.warn('임시 저장을 쓰지 못했어요', e)
    return null
  }
}

/** 임시 저장 읽기. 없거나 30일이 지났으면 null */
export async function readDraft<T>(key: string): Promise<T | null> {
  const saved = (await run('readonly', (s) => s.get(key))) as Saved | null | undefined
  if (!saved) return null
  if (Date.now() - saved.savedAt > DRAFT_KEEP_MS) {
    await removeDraft(key)
    return null
  }
  return saved.data as T
}

export async function writeDraft(key: string, data: unknown): Promise<void> {
  await run('readwrite', (s) => s.put({ savedAt: Date.now(), data } satisfies Saved, key))
}

export async function removeDraft(key: string): Promise<void> {
  await run('readwrite', (s) => s.delete(key))
}

/** 이 기기의 임시 저장 모두 지우기 (로그아웃할 때) */
export async function clearDrafts(): Promise<void> {
  await run('readwrite', (s) => s.clear())
}

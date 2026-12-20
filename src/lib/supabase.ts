import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  throw new Error(
    'Supabase 연결 정보가 없습니다. .env.example을 .env.local로 복사해 값을 채워 주세요 (docs/guide/supabase-setup.md).',
  )
}

/**
 * 앱 전체에서 쓰는 Supabase 클라이언트 하나.
 * 공개(publishable) 키만 쓰며, 데이터 보호는 cn_ 테이블의 RLS가 맡습니다.
 * 로그인 계정은 같은 프로젝트("Travel Apps")를 쓰는 여행 수첩과 함께 씁니다.
 */
export const supabase = createClient<Database>(url, key, {
  auth: { flowType: 'pkce' },
})

/** 이메일 링크가 돌아올 주소 (Supabase 대시보드 Redirect URLs에 등록되어 있어야 합니다) */
export function redirectUrl(path: string): string {
  return new URL(path, window.location.origin).toString()
}

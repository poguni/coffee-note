/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_KAKAO_JS_KEY?: string
  readonly VITE_GOOGLE_MAPS_KEY?: string
  readonly VITE_GOOGLE_MAP_ID_ROASTERY?: string
  readonly VITE_GOOGLE_MAP_ID_LAB?: string
  readonly VITE_GOOGLE_MAP_ID_KISSATEN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** package.json의 버전 (vite.config.ts의 define) */
declare const __APP_VERSION__: string

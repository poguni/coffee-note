/**
 * 카카오맵 JavaScript SDK 불러오기 (지금 열린 도서관 src/map/kakao.ts에서 옮김).
 * 지도가 필요한 화면을 열 때만 한 번 불러오고, 실패하면 다음에 다시 시도할 수 있게 비웁니다.
 */
const SDK_TIMEOUT_MS = 10_000
let sdk: Promise<typeof kakao> | null = null

export const KAKAO_JS_KEY: string | null = import.meta.env.VITE_KAKAO_JS_KEY || null

export function loadKakaoSdk(key: string): Promise<typeof kakao> {
  sdk ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`
    script.async = true
    const fail = () => {
      clearTimeout(timer)
      script.remove()
      sdk = null
      reject(new Error('카카오맵 SDK를 불러오지 못했습니다'))
    }
    const timer = setTimeout(fail, SDK_TIMEOUT_MS)
    script.onerror = fail
    script.onload = () => {
      const k = window.kakao
      if (!k?.maps?.load) return fail()
      k.maps.load(() => {
        clearTimeout(timer)
        resolve(k)
      })
    }
    document.head.append(script)
  })
  return sdk
}

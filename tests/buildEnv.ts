/** 배포와 같은 빌드로 도는 테스트(PWA·성능)가 쓰는 가짜 값. 모든 요청을 가로채므로 실제 키가 필요 없습니다 */
export const FAKE_BUILD_ENV = {
  VITE_SUPABASE_URL: 'https://exsxsbqrjuwnvdssohae.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'e2e-anon-key',
  VITE_KAKAO_JS_KEY: 'e2e-fake-key',
  VITE_GOOGLE_MAPS_KEY: 'e2e-fake-key',
  VITE_GOOGLE_MAP_ID_ROASTERY: 'e2e-map-roastery',
  VITE_GOOGLE_MAP_ID_LAB: 'e2e-map-lab',
  VITE_GOOGLE_MAP_ID_KISSATEN: 'e2e-map-kissaten',
}

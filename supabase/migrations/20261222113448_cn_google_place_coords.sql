-- 구글 장소 데이터 저장 규칙 (구현 계획 M3-0, 2026-12-22)
-- 구글 약관: 장소 ID는 계속 저장 가능, 좌표는 최대 30일만 보관, 이름·주소는 저장하지 않음.
-- 그래서 구글 매장은 좌표를 받은 시각을 함께 두고, 앱이 30일 전에 장소 ID로 다시 받습니다.
-- 이름은 사용자가 확인·고친 값, 주소(address·road_address)는 비워 두고 화면에서 조회합니다.
alter table public.cn_cafes
  add column coords_fetched_at timestamptz;

alter table public.cn_cafes
  add constraint cn_cafes_google_place check (
    provider <> 'google' or (provider_place_id is not null and coords_fetched_at is not null)
  );

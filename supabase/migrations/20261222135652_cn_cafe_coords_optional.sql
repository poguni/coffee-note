-- 구글에서 없어진 장소(폐업 등)의 좌표는 더 갱신할 수 없어 약관(30일)에 따라 지웁니다 (구현 계획 M3, 2026-12-22).
-- 그런 매장은 직접 지정한 매장(manual)으로 바꾸고 좌표를 비워, 기록은 남기고 지도에는 그리지 않습니다.
alter table public.cn_cafes alter column lat drop not null;
alter table public.cn_cafes alter column lng drop not null;
alter table public.cn_cafes add constraint cn_cafes_coords_pair check ((lat is null) = (lng is null));
alter table public.cn_cafes add constraint cn_cafes_coords_only_manual_missing check (
  lat is not null or provider = 'manual');

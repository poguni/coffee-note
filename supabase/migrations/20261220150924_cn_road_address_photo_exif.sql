-- 매장 도로명 주소·건물명, 사진 EXIF (2026-12-21 사용자 요청)
-- 1) 카카오 도로명 주소(예: 서울 종로구 삼봉로 81)와 건물 이름(예: 두산위브파빌리온). 층·호수는 카카오 API가 주지 않음
alter table public.cn_cafes
  add column road_address text check (char_length(road_address) <= 200),
  add column building_name text check (char_length(building_name) <= 100);

-- 2) 사진 EXIF: 줄인 파일은 다시 그리면서 EXIF가 사라지므로, 올리기 전에 원본에서 읽은 값을 저장합니다.
--    exif는 읽은 태그 전체(16KB 이하), taken_at·lat·lng는 나중에 찾기 쉽게 따로 둡니다
alter table public.cn_photos
  add column exif jsonb not null default '{}'
    check (jsonb_typeof(exif) = 'object' and pg_column_size(exif) <= 16384),
  add column taken_at timestamptz,
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180);

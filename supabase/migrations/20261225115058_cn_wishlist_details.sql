-- 가 보고 싶은 카페: 직접 적은 별점, 다녀온 표시, 직접 정한 순서 (2026-12-25 사용자 요청)
alter table public.cn_cafes
  add column wish_rating numeric(2, 1) check (wish_rating between 0 and 5),
  add column wish_visited boolean not null default false,
  add column wish_order integer;

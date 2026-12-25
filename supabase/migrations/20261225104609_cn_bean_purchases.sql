-- 원두 구매 기록 (PRD R-08, 구현 계획 9-5): 매장에서 산 원두의 구매일, 가격, 용량, 로스팅 날짜
create table public.cn_bean_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cafe_id uuid not null,
  name text not null check (char_length(name) between 1 and 100),
  purchased_on date not null default current_date,
  price integer check (price >= 0),
  currency text check (currency ~ '^[A-Z]{3}$'),
  weight_g integer check (weight_g > 0),
  roasted_on date,
  memo text check (char_length(memo) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 방문처럼, 구매 기록이 있는 매장은 지우지 못하게 막습니다
  foreign key (cafe_id, user_id) references public.cn_cafes (id, user_id) on delete restrict
);

create index cn_bean_purchases_user_date_idx on public.cn_bean_purchases (user_id, purchased_on desc);
create index cn_bean_purchases_cafe_idx on public.cn_bean_purchases (cafe_id, user_id);

create trigger cn_bean_purchases_updated_at before update on public.cn_bean_purchases
  for each row execute function public.cn_set_updated_at();

alter table public.cn_bean_purchases enable row level security;
create policy cn_bean_purchases_own on public.cn_bean_purchases for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.cn_bean_purchases from anon, authenticated;
grant select, insert, update, delete on public.cn_bean_purchases to authenticated;

-- 지역 컬렉션 (PRD M-10, 구현 계획 9-6): "교토 카페 투어"처럼 이름을 붙인 매장 묶음
create table public.cn_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

-- 컬렉션에 담긴 매장. 컬렉션이나 매장을 지우면 담은 표시만 함께 지워집니다 (매장과 기록은 남음)
create table public.cn_collection_cafes (
  collection_id uuid not null,
  cafe_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (collection_id, cafe_id),
  foreign key (collection_id, user_id) references public.cn_collections (id, user_id) on delete cascade,
  foreign key (cafe_id, user_id) references public.cn_cafes (id, user_id) on delete cascade
);

create index cn_collections_user_idx on public.cn_collections (user_id);
create index cn_collection_cafes_user_idx on public.cn_collection_cafes (user_id);
create index cn_collection_cafes_collection_idx on public.cn_collection_cafes (collection_id, user_id);
create index cn_collection_cafes_cafe_idx on public.cn_collection_cafes (cafe_id, user_id);

create trigger cn_collections_updated_at before update on public.cn_collections
  for each row execute function public.cn_set_updated_at();

alter table public.cn_collections enable row level security;
alter table public.cn_collection_cafes enable row level security;
create policy cn_collections_own on public.cn_collections for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cn_collection_cafes_own on public.cn_collection_cafes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.cn_collections, public.cn_collection_cafes from anon, authenticated;
grant select, insert, update, delete on public.cn_collections, public.cn_collection_cafes to authenticated;

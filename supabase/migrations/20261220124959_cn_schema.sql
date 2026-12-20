-- 커피 노트(Coffee Note) 테이블, 행 단위 보안(RLS), 권한
-- 이 Supabase 프로젝트("Travel Apps")는 여러 여행 앱이 함께 씁니다. 이 앱의 객체는 모두 cn_ 으로 시작하고,
-- 다른 앱의 객체(tn_ 등)와 auth 설정은 건드리지 않습니다. (PRD 9장, 구현 계획 5장)

-- ───────── 공통: updated_at 자동 갱신 ─────────
create function public.cn_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ───────── 사용자 설정 (공용 프로젝트라 profiles 대신 앱 전용 테이블) ─────────
create table public.cn_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  theme text not null default 'roastery' check (theme in ('roastery', 'lab', 'kissaten')),
  beginner_mode boolean not null default true,
  default_country text not null default 'KR' check (default_country ~ '^[A-Z]{2}$'),
  last_map_tab text check (last_map_tab in ('kr', 'jp', 'all')),
  help_counts jsonb not null default '{}' check (jsonb_typeof(help_counts) = 'object'),
  -- 기록 번호(KR-0042)의 마지막 순번. 한 잔을 지워도 번호를 다시 쓰지 않도록 여기서 셉니다 (구현 계획 3장 1)
  last_drink_seq integer not null default 0 check (last_drink_seq >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────── 매장 ─────────
create table public.cn_cafes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  name_alias text check (char_length(name_alias) <= 100),
  country text not null check (country ~ '^[A-Z]{2}$'),
  city text check (char_length(city) <= 50),
  district text check (char_length(district) <= 50),
  city_en text check (char_length(city_en) <= 40),
  address text check (char_length(address) <= 200),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  provider text not null check (provider in ('kakao', 'google', 'manual')),
  provider_place_id text check (char_length(provider_place_id) <= 300),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  is_wishlist boolean not null default false,
  memo text check (char_length(memo) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 자식 테이블이 (cafe_id, user_id)로 참조해, 다른 사람의 매장에 방문을 붙일 수 없게 합니다
  unique (id, user_id)
);

-- 같은 검색 결과(장소 ID)를 두 번 저장하지 않고 다시 씁니다
create unique index cn_cafes_place_uniq on public.cn_cafes (user_id, provider, provider_place_id)
  where provider_place_id is not null;

-- ───────── 방문 ─────────
create table public.cn_visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cafe_id uuid not null,
  visited_at date not null default current_date,
  -- 매장 평가: 원두 아이콘 0.5 단위 × 2 = 1~10
  rating_mood smallint check (rating_mood between 1 and 10),
  rating_seat smallint check (rating_seat between 1 and 10),
  rating_service smallint check (rating_service between 1 and 10),
  rating_value smallint check (rating_value between 1 and 10),
  revisit text check (revisit in ('yes', 'maybe', 'no')),
  memo text check (char_length(memo) <= 1000),
  is_detailed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 방문 기록이 있는 매장은 지우지 못하게 막습니다 (구현 계획 4.5)
  foreign key (cafe_id, user_id) references public.cn_cafes (id, user_id) on delete restrict,
  unique (id, user_id)
);

-- ───────── 원두 ─────────
create table public.cn_beans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text check (char_length(name) <= 100),
  roaster text check (char_length(roaster) <= 100),
  origin_country text check (char_length(origin_country) <= 50),
  origin_region text check (char_length(origin_region) <= 100),
  varieties text[] not null default '{}' check (cardinality(varieties) <= 10),
  process text check (char_length(process) <= 40),
  roast_level text check (roast_level in ('light', 'medium', 'dark')),
  roaster_notes text[] not null default '{}' check (cardinality(roaster_notes) <= 20),
  is_blend boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

-- ───────── 음료 한 잔 ─────────
create table public.cn_drinks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  visit_id uuid not null,
  bean_id uuid,
  -- 기록 번호용 순번: 트리거(cn_drinks_seq)가 붙이고 바꾸지 못하게 합니다
  seq integer not null default 0,
  name text not null check (char_length(name) between 1 and 100),
  drink_type text not null default 'black'
    check (drink_type in ('black', 'milk', 'cream', 'signature', 'decaf')),
  temperature text check (temperature in ('hot', 'ice')),
  brew_method text check (char_length(brew_method) <= 40),
  size text check (char_length(size) <= 20),
  price integer check (price >= 0),
  currency text check (currency ~ '^[A-Z]{3}$'),
  overall smallint not null check (overall between 1 and 10),
  reorder text check (reorder in ('yes', 'maybe', 'no')),
  intensity jsonb not null default '{}' check (jsonb_typeof(intensity) = 'object'),
  qualities text[] not null default '{}' check (cardinality(qualities) <= 30),
  flavor_tags text[] not null default '{}' check (cardinality(flavor_tags) <= 30),
  type_scores jsonb not null default '{}' check (jsonb_typeof(type_scores) = 'object'),
  blind_tags text[] not null default '{}' check (cardinality(blind_tags) <= 30),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (visit_id, user_id) references public.cn_visits (id, user_id) on delete cascade,
  foreign key (bean_id, user_id) references public.cn_beans (id, user_id) on delete set null (bean_id),
  unique (user_id, seq),
  -- 사진이 같은 방문·같은 사용자의 잔에만 연결되도록 참조 대상으로 씁니다
  unique (id, visit_id, user_id)
);

-- ───────── 사진 ─────────
create table public.cn_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  visit_id uuid not null,
  drink_id uuid,
  kind text not null check (kind in ('cafe', 'drink', 'bean')),
  -- {user_id}/{visit_id}/{uuid}.webp — 첫 폴더가 본인 user_id여야 합니다 (Storage 정책과 같은 규칙)
  storage_path text not null check (split_part(storage_path, '/', 1) = user_id::text),
  thumb_path text not null check (split_part(thumb_path, '/', 1) = user_id::text),
  width integer check (width > 0),
  height integer check (height > 0),
  is_cover boolean not null default false,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (visit_id, user_id) references public.cn_visits (id, user_id) on delete cascade,
  foreign key (drink_id, visit_id, user_id) references public.cn_drinks (id, visit_id, user_id)
    on delete set null (drink_id)
);

-- 대표 사진은 방문마다 한 장 (PRD P-03)
create unique index cn_photos_one_cover on public.cn_photos (visit_id) where is_cover;

-- ───────── 트리거: 기록 번호 ─────────
-- 새 잔에는 cn_settings.last_drink_seq + 1을 붙이고, 고칠 때는 원래 번호를 지킵니다.
-- 설정 행을 잠그고 세므로 두 기기에서 동시에 저장해도 번호가 겹치지 않습니다.
create function public.cn_drinks_seq()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.seq = old.seq;
    return new;
  end if;
  insert into public.cn_settings as s (user_id, last_drink_seq)
  values (new.user_id, 1)
  on conflict (user_id) do update set last_drink_seq = s.last_drink_seq + 1
  returning s.last_drink_seq into new.seq;
  return new;
end;
$$;

-- ───────── 트리거: 방문 1건당 사진 최대 3장 (PRD P-01, 9.3) ─────────
create function public.cn_photos_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- 같은 방문에 동시에 올려도 세는 순서를 지키도록 방문 행을 잠급니다
  perform 1 from public.cn_visits where id = new.visit_id for update;
  if (select count(*) from public.cn_photos where visit_id = new.visit_id) >= 3 then
    raise exception '방문 한 번에 사진은 3장까지 올릴 수 있어요' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger cn_drinks_seq before insert or update on public.cn_drinks
  for each row execute function public.cn_drinks_seq();
create trigger cn_photos_limit before insert on public.cn_photos
  for each row execute function public.cn_photos_limit();

-- ───────── 인덱스 (외래 키와 자주 쓰는 정렬) ─────────
create index cn_cafes_user_idx on public.cn_cafes (user_id);
create index cn_visits_user_date_idx on public.cn_visits (user_id, visited_at desc);
create index cn_visits_cafe_idx on public.cn_visits (cafe_id, user_id);
create index cn_beans_user_idx on public.cn_beans (user_id);
create index cn_drinks_visit_idx on public.cn_drinks (visit_id, user_id);
create index cn_drinks_bean_idx on public.cn_drinks (bean_id, user_id);
create index cn_photos_visit_idx on public.cn_photos (visit_id, user_id);
create index cn_photos_drink_idx on public.cn_photos (drink_id, visit_id, user_id);

-- ───────── updated_at 트리거 ─────────
create trigger cn_settings_updated_at before update on public.cn_settings
  for each row execute function public.cn_set_updated_at();
create trigger cn_cafes_updated_at before update on public.cn_cafes
  for each row execute function public.cn_set_updated_at();
create trigger cn_visits_updated_at before update on public.cn_visits
  for each row execute function public.cn_set_updated_at();
create trigger cn_beans_updated_at before update on public.cn_beans
  for each row execute function public.cn_set_updated_at();
create trigger cn_drinks_updated_at before update on public.cn_drinks
  for each row execute function public.cn_set_updated_at();
create trigger cn_photos_updated_at before update on public.cn_photos
  for each row execute function public.cn_set_updated_at();

-- ───────── RLS: 본인 데이터만 읽고 쓰기 ─────────
alter table public.cn_settings enable row level security;
alter table public.cn_cafes enable row level security;
alter table public.cn_visits enable row level security;
alter table public.cn_beans enable row level security;
alter table public.cn_drinks enable row level security;
alter table public.cn_photos enable row level security;

create policy cn_settings_own on public.cn_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cn_cafes_own on public.cn_cafes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cn_visits_own on public.cn_visits for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cn_beans_own on public.cn_beans for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cn_drinks_own on public.cn_drinks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cn_photos_own on public.cn_photos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ───────── 권한: 로그인 사용자만, 로그인 전(anon)은 접근 불가 ─────────
revoke all on public.cn_settings, public.cn_cafes, public.cn_visits, public.cn_beans,
  public.cn_drinks, public.cn_photos from anon;
grant select, insert, update, delete on public.cn_settings, public.cn_cafes, public.cn_visits,
  public.cn_beans, public.cn_drinks, public.cn_photos to authenticated;
revoke execute on function public.cn_set_updated_at() from public, anon, authenticated;
revoke execute on function public.cn_drinks_seq() from public, anon, authenticated;
revoke execute on function public.cn_photos_limit() from public, anon, authenticated;

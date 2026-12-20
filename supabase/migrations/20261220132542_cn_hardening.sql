-- M0 코드 리뷰 반영: 권한 줄이기, 기록 번호 카운터 보호, 사진 3장 제한 우회 막기

-- 1) Supabase 기본 권한으로 남은 TRUNCATE(RLS를 무시함)·REFERENCES·TRIGGER를 회수합니다
revoke truncate, references, trigger on public.cn_settings, public.cn_cafes, public.cn_visits,
  public.cn_beans, public.cn_drinks, public.cn_photos from authenticated;

-- 2) 기록 번호 카운터(last_drink_seq)는 트리거만 바꿉니다.
--    트리거를 security definer로 바꿔 사용자에게 이 열의 쓰기 권한을 주지 않아도 되게 하고,
--    누구의 카운터를 올릴지는 요청한 사용자(auth.uid())로 정합니다.
create or replace function public.cn_drinks_seq()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.seq = old.seq;
    return new;
  end if;
  -- 다른 사람 이름으로 넣으려는 행은 여기서 막습니다 (RLS의 with check도 뒤에서 한 번 더 막음)
  if auth.uid() is not null and new.user_id is distinct from auth.uid() then
    raise exception '본인 기록만 저장할 수 있어요' using errcode = 'insufficient_privilege';
  end if;
  insert into public.cn_settings as s (user_id, last_drink_seq)
  values (new.user_id, 1)
  on conflict (user_id) do update set last_drink_seq = s.last_drink_seq + 1
  returning s.last_drink_seq into new.seq;
  return new;
end;
$$;
revoke execute on function public.cn_drinks_seq() from public, anon, authenticated;

revoke insert, update on public.cn_settings from authenticated;
grant insert (user_id, theme, beginner_mode, default_country, last_map_tab, help_counts)
  on public.cn_settings to authenticated;
grant update (user_id, theme, beginner_mode, default_country, last_map_tab, help_counts)
  on public.cn_settings to authenticated;

-- 3) 사진을 다른 방문으로 옮길 때도 방문당 3장 제한을 지킵니다
create or replace function public.cn_photos_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- 같은 방문에 동시에 올려도 세는 순서를 지키도록 방문 행을 잠급니다
  perform 1 from public.cn_visits where id = new.visit_id for update;
  if (select count(*) from public.cn_photos
      where visit_id = new.visit_id and id is distinct from new.id) >= 3 then
    raise exception '방문 한 번에 사진은 3장까지 올릴 수 있어요' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke execute on function public.cn_photos_limit() from public, anon, authenticated;

drop trigger cn_photos_limit on public.cn_photos;
create trigger cn_photos_limit before insert or update of visit_id on public.cn_photos
  for each row execute function public.cn_photos_limit();

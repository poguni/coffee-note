-- 가 보고 싶은 카페(M-06): 그 매장에 방문 기록이 생기면 '가 보고 싶은 곳' 표시를 끕니다 (구현 계획 3-6)
-- 빠른 기록·기록 고치기(매장 바꾸기) 어느 쪽으로 방문이 붙어도 같게 동작하도록 DB에서 처리합니다.
create function public.cn_visit_clears_wishlist()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.cn_cafes
     set is_wishlist = false
   where id = new.cafe_id
     and user_id = new.user_id
     and is_wishlist;
  return new;
end;
$$;

revoke execute on function public.cn_visit_clears_wishlist() from public, anon, authenticated;

create trigger cn_visits_clear_wishlist
  after insert or update of cafe_id on public.cn_visits
  for each row execute function public.cn_visit_clears_wishlist();

-- cn_photos.user_id 외래 키에 인덱스 (Supabase 성능 점검 unindexed_foreign_keys)
create index cn_photos_user_idx on public.cn_photos (user_id);

-- 커피 노트 사진 저장소 (PRD 9.3, 구현 계획 5.3)
-- 비공개 버킷 cn-photos. 경로는 {user_id}/{visit_id}/{파일 이름}이며, 본인 폴더에만 접근합니다.
-- 사진은 브라우저에서 줄여 올리므로 WebP와 (WebP를 못 만드는 브라우저용) JPEG만, 장당 5MB까지 받습니다.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cn-photos', 'cn-photos', false, 5242880, array['image/webp', 'image/jpeg']);

create policy cn_photos_bucket_select_own on storage.objects for select to authenticated
  using (bucket_id = 'cn-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy cn_photos_bucket_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'cn-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy cn_photos_bucket_update_own on storage.objects for update to authenticated
  using (bucket_id = 'cn-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'cn-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy cn_photos_bucket_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'cn-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

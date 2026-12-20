-- 사진 화질 설정 (standard: 긴 변 1600px / medium: 2000px / original: 줄이지 않음)
alter table public.cn_settings
  add column photo_quality text not null default 'standard'
  check (photo_quality in ('standard', 'medium', 'original'));

-- cn_settings는 열 단위로 쓰기 권한을 줍니다 (cn_hardening): 새 열도 함께 허용
grant insert (photo_quality), update (photo_quality) on public.cn_settings to authenticated;

-- 원본 사진은 5MB를 넘을 수 있어 장당 한도를 50MB로 올립니다 (무료 요금제의 최대 업로드 크기)
update storage.buckets set file_size_limit = 52428800 where id = 'cn-photos';

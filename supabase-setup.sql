-- =====================================================
-- 금촌교회 청년부 온라인 주보 · Supabase 설정
-- Supabase 대시보드 → SQL Editor → New query 에
-- 이 파일 내용을 통째로 붙여넣고 [Run] 을 누르세요.
-- (맨 아래 이메일만 본인 것으로 바꾸고 실행!)
-- =====================================================

-- 1) 주보 테이블 (주보 1개 = 한 줄)
create table if not exists public.bulletins (
  id           uuid primary key default gen_random_uuid(),
  service_date date not null unique,
  published    boolean not null default false,
  data         jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);

-- 2) 관리자 명단 (여기에 있는 이메일만 수정 가능)
create table if not exists public.admins (
  email text primary key
);

-- 3) 관리자인지 확인하는 함수
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 4) 보안 규칙
alter table public.bulletins enable row level security;
alter table public.admins    enable row level security;

drop policy if exists "공개 주보는 누구나 읽기" on public.bulletins;
drop policy if exists "관리자 추가"           on public.bulletins;
drop policy if exists "관리자 수정"           on public.bulletins;
drop policy if exists "관리자 삭제"           on public.bulletins;
drop policy if exists "관리자 명단 보기"       on public.admins;

create policy "공개 주보는 누구나 읽기" on public.bulletins
  for select using (published or public.is_admin());
create policy "관리자 추가" on public.bulletins
  for insert with check (public.is_admin());
create policy "관리자 수정" on public.bulletins
  for update using (public.is_admin()) with check (public.is_admin());
create policy "관리자 삭제" on public.bulletins
  for delete using (public.is_admin());
create policy "관리자 명단 보기" on public.admins
  for select using (public.is_admin());

-- 5) 악보 이미지 저장소 (누구나 보기 / 관리자만 올리기·지우기)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sheets', 'sheets', true, 10485760,
        array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "악보 관리자 보기"   on storage.objects;
drop policy if exists "악보 관리자 올리기" on storage.objects;
drop policy if exists "악보 관리자 수정"   on storage.objects;
drop policy if exists "악보 관리자 삭제"   on storage.objects;

create policy "악보 관리자 보기" on storage.objects
  for select to authenticated using (bucket_id = 'sheets' and public.is_admin());
create policy "악보 관리자 올리기" on storage.objects
  for insert to authenticated with check (bucket_id = 'sheets' and public.is_admin());
create policy "악보 관리자 수정" on storage.objects
  for update to authenticated using (bucket_id = 'sheets' and public.is_admin());
create policy "악보 관리자 삭제" on storage.objects
  for delete to authenticated using (bucket_id = 'sheets' and public.is_admin());

-- 6) ✏️ 관리자 이메일 등록 (여러 명이면 줄을 추가하세요)
insert into public.admins (email) values
  ('여기에-본인이메일@gmail.com')
on conflict do nothing;

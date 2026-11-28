-- =====================================================
-- 총회 투표용 추가 설정 (한 번만 실행)
-- SQL Editor → New query → 붙여넣고 Run
-- =====================================================

-- 진행 상태 (한 줄만 사용)
create table if not exists public.election (
  id         int primary key default 1 check (id = 1),
  state      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 투표지 (누가 찍었는지는 저장하지 않음 · 기기별 1표)
create table if not exists public.votes (
  id         uuid primary key default gen_random_uuid(),
  round      text not null,
  token      text not null,
  choice     jsonb not null,
  created_at timestamptz not null default now(),
  unique (round, token)
);

-- 지금 이 라운드가 투표 중인지 확인
create or replace function public.vote_open(r text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.election
    where id = 1 and (
      (state->>'stage' = 'agenda'   and state->'agenda'->>'round' = r) or
      (state->>'stage' = 'officers' and state->>'officersRound'   = r)
    )
  );
$$;

alter table public.election enable row level security;
alter table public.votes    enable row level security;

drop policy if exists "진행상태 누구나 보기" on public.election;
drop policy if exists "진행상태 관리자 추가" on public.election;
drop policy if exists "진행상태 관리자 수정" on public.election;
drop policy if exists "투표 중일 때만 투표"  on public.votes;
drop policy if exists "투표 관리자만 보기"   on public.votes;
drop policy if exists "투표 관리자만 삭제"   on public.votes;

create policy "진행상태 누구나 보기" on public.election for select using (true);
create policy "진행상태 관리자 추가" on public.election for insert with check (public.is_admin());
create policy "진행상태 관리자 수정" on public.election for update using (public.is_admin()) with check (public.is_admin());

create policy "투표 중일 때만 투표" on public.votes for insert with check (public.vote_open(round));
create policy "투표 관리자만 보기"  on public.votes for select using (public.is_admin());
create policy "투표 관리자만 삭제"  on public.votes for delete using (public.is_admin());

grant select on public.election to anon, authenticated;
grant insert, update on public.election to authenticated;
grant insert on public.votes to anon, authenticated;
grant select, delete on public.votes to authenticated;

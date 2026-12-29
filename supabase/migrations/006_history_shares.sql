-- Each owner and filter combination gets its own immutable, opaque link.
begin;

create table if not exists public.history_shares (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  filters text not null check (length(filters) <= 256),
  created_at timestamptz not null default now(),
  unique (user_id, filters)
);

alter table public.history_shares enable row level security;
revoke all on public.history_shares from public, anon, authenticated;
grant select, insert (user_id, filters) on public.history_shares to authenticated;
grant select on public.history_shares to service_role;

drop policy if exists "read own history shares" on public.history_shares;
create policy "read own history shares" on public.history_shares for select
  to authenticated using (auth.uid() = user_id);
drop policy if exists "create own history shares" on public.history_shares;
create policy "create own history shares" on public.history_shares for insert
  to authenticated with check (auth.uid() = user_id);

-- The server resolves public links with the service role.
drop policy if exists "public_read" on public.share_settings;
-- Expire tokens produced by the previous 16-byte hex generator.
update public.share_settings set token = gen_random_uuid()::text
where token ~ '^[0-9a-f]{32}$';
commit;

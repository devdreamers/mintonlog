begin;

-- matches, history_shares and share_settings already cascade on their parent.
alter table public.tournaments
  drop constraint if exists tournaments_user_id_fkey,
  add constraint tournaments_user_id_fkey foreign key (user_id)
    references auth.users(id) on delete cascade;

-- A separate table keeps old, non-expiring tokens out of the new routes.
create table if not exists public.share_links (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  filters text check (length(filters) <= 256),
  payload text check (length(payload) between 1 and 262144),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check ((filters is null) <> (payload is null))
);
create index if not exists share_links_expiry on public.share_links(expires_at);
create index if not exists share_links_owner on public.share_links(user_id);
alter table public.share_links enable row level security;
revoke all on public.share_links from public, anon, authenticated;
grant select (token), insert (filters, payload) on public.share_links to authenticated;
grant select on public.share_links to service_role;
drop policy if exists own_link_read on public.share_links;
create policy own_link_read on public.share_links for select
  to authenticated using (auth.uid() = user_id and expires_at > now());
drop policy if exists own_link_insert on public.share_links;
create policy own_link_insert on public.share_links for insert
  to authenticated with check (auth.uid() = user_id);

create extension if not exists pg_cron;
select cron.schedule('mintonlog-expire-links', '* * * * *', $job$
  delete from public.share_links where expires_at <= now();
  delete from public.history_shares where exists (select 1 from public.share_links);
$job$);

-- Include orphaned uploads. Only the Storage API should delete the files.
create or replace function public.account_screenshots(account_id uuid)
returns table (name text)
language sql stable security definer set search_path = ''
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'screenshots'
    and coalesce(o.owner_id, o.owner::text) = account_id::text
  order by o.name limit 100;
$$;
revoke all on function public.account_screenshots(uuid) from public, anon, authenticated;
grant execute on function public.account_screenshots(uuid) to service_role;

commit;

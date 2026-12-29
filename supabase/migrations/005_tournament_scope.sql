-- Existing records remain unclassified until the owner edits them.
alter table public.tournaments
  add column if not exists scope text check (scope in ('전국', '지역'));

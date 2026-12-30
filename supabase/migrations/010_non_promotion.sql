begin;

alter table public.tournaments add column if not exists non_promotion boolean not null default false;

-- Only the server may call this function. NULL exports, an array appends.
create or replace function public.transfer_records(account_id uuid, records jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  entry jsonb;
  new_id uuid;
begin
  if not exists (
    select 1 from auth.users u where u.id = account_id
      and u.raw_app_meta_data -> 'data_transfer' = 'true'::jsonb
  ) then
    raise insufficient_privilege;
  end if;

  if records is null then
    return (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'date', t.date, 'event', t.event,
        'category', t.category, 'placement', t.placement, 'scope', t.scope,
        'partner', t.partner, 'venue', t.venue, 'team_name', t.team_name,
        'non_promotion', t.non_promotion,
        'matches', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'round', m.round, 'result', m.result, 'opponent_team', m.opponent_team,
            'opponent1', coalesce(m.opponent1, ''), 'opponent2', coalesce(m.opponent2, ''),
            'score_us', m.scores #> '{0,us}', 'score_them', m.scores #> '{0,them}'
          ) || case when jsonb_array_length(m.scores) > 1
                    then jsonb_build_object('scores', m.scores) else '{}'::jsonb end
          order by m.created_at, m.id), '[]'::jsonb)
          from public.matches m where m.tournament_id = t.id
        )
      ) order by t.date desc, t.id), '[]'::jsonb)
      from public.tournaments t where t.user_id = account_id
    );
  end if;

  -- All inserts share one transaction. Never reuse IDs from the file.
  for entry in select value from jsonb_array_elements(records) loop
    insert into public.tournaments (user_id, name, date, event, category, placement, scope, partner, venue, team_name, non_promotion)
    values (account_id, entry->>'name', (entry->>'date')::date, entry->>'event',
      entry->>'category', entry->>'placement', entry->>'scope', entry->>'partner', entry->>'venue',
      nullif(trim(entry->>'team_name'), ''), coalesce((entry->>'non_promotion')::boolean, false))
    returning id into new_id;

    insert into public.matches (tournament_id, round, result, opponent_team, opponent1, opponent2, scores)
    select new_id, m->>'round', m->>'result', m->>'opponent_team',
      m->>'opponent1', m->>'opponent2', m->'scores'
    from jsonb_array_elements(entry->'matches') as games(m);
  end loop;
  return jsonb_array_length(records);
end;
$$;

revoke all on function public.transfer_records(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.transfer_records(uuid, jsonb) to service_role;
commit;

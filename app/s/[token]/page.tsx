import { displayName } from '@/lib/displayName'
import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import HistoryView from '@/components/HistoryView'
import type { SharedMatch } from '@/components/SharedTournament'
import { filterQuery, history, type HistoryItem, type HistoryParams } from '@/lib/history'

export const metadata = { robots: { index: false, follow: false } }

export default async function SharedPage({
  params, searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<HistoryParams>
}) {
  const { token } = await params
  // Legacy links used a single hex token for every combination of filters.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) notFound()
  const supabase = createServiceClient()
  const { data: settings, error: lookupError } = await supabase
    .from('history_shares')
    .select('user_id, filters')
    .eq('token', token)
    .maybeSingle()
  if (lookupError) throw lookupError
  if (!settings?.user_id || typeof settings.filters !== 'string') notFound()

  const locked = settings.filters !== ''
  const selection: HistoryParams = locked
    ? Object.fromEntries(new URLSearchParams(settings.filters))
    : await searchParams

  const items: HistoryItem[] = []
  const pageSize = 1000
  while (true) {
    const { data, error } = await supabase.from('tournaments')
      .select('id, name, date, event, scope, category, placement')
      .eq('user_id', settings.user_id)
      .order('date', { ascending: false })
      .order('id')
      .range(items.length, items.length + pageSize - 1)
    if (error) throw error
    items.push(...data)
    if (data.length < pageSize) break
  }

  const { visible, filters } = history(items, selection)
  // Never silently drop a saved restriction, even if the filter options change.
  if (locked && filterQuery(filters).toString() !== settings.filters) notFound()

  const owner = supabase.auth.admin.getUserById(settings.user_id)
  const matches: SharedMatch[] = []
  for (let i = 0; i < visible.length; i += 100) {
    const ids = visible.slice(i, i + 100).map(t => t.id)
    for (let start = 0; ; start += pageSize) {
      const { data, error } = await supabase.from('matches')
        .select('id, tournament_id, round, result, scores, opponent_team, opponent1, opponent2')
        .in('tournament_id', ids)
        .order('created_at').order('id')
        .range(start, start + pageSize - 1)
      if (error) throw error
      matches.push(...data)
      if (data.length < pageSize) break
    }
  }

  const { data: { user } } = await owner
  return (
    <main>
      <h1 className="bg-header px-5 pt-4 text-xl font-bold text-white [overflow-wrap:anywhere]">
        {user ? displayName(user) + '님의 대회 기록' : '대회 기록'}
      </h1>
      <HistoryView items={items} params={selection} shared={{ path: '/s/' + token, locked, matches }} />
    </main>
  )
}

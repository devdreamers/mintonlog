import { displayName } from '@/lib/displayName'
import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import HistoryView from '@/components/HistoryView'
import type { SharedMatch } from '@/components/SharedTournament'
import StatsClient from '@/app/stats/StatsClient'
import { matchAnalysis, type Score } from '@/lib/matchAnalysis'
import { luckyPartners, partners } from '@/lib/partners'
import { analysisPrefix, partnerAnalysisPrefix, selectTournaments, filterQuery, history, type HistoryItem, type HistoryParams } from '@/lib/history'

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

  // Only new analysis tokens authorize sharing partner names.
  const includePartners = settings.filters.startsWith(partnerAnalysisPrefix)
  const prefix = includePartners ? partnerAnalysisPrefix : analysisPrefix
  const isAnalysis = settings.filters.startsWith(prefix)
  const saved = isAnalysis ? settings.filters.slice(prefix.length) : settings.filters
  const locked = saved !== ''
  const selection: HistoryParams = locked
    ? Object.fromEntries(new URLSearchParams(saved))
    : await searchParams

  const items: HistoryItem[] = []
  const pageSize = 1000
  while (true) {
    const table = supabase.from('tournaments')
    const query = includePartners
      ? table.select('id, name, date, event, scope, category, placement, venue, partner')
      : isAnalysis
        ? table.select('id, name, date, event, scope, category, placement, venue')
        : table.select('id, name, date, event, scope, category, placement')
    const { data, error } = await query
      .eq('user_id', settings.user_id)
      .order('date', { ascending: isAnalysis })
      .order('id')
      .range(items.length, items.length + pageSize - 1)
    if (error) throw error
    items.push(...data)
    if (data.length < pageSize) break
  }

  async function loadMatches<T>(visible: HistoryItem[], columns: string) {
    const matches: T[] = []
    for (let i = 0; i < visible.length; i += 100) {
      const ids = visible.slice(i, i + 100).map(t => t.id)
      for (let start = 0; ; start += pageSize) {
        const { data, error } = await supabase.from('matches')
          .select(columns).in('tournament_id', ids)
          .order('created_at').order('id')
          .range(start, start + pageSize - 1)
          .overrideTypes<T[], { merge: false }>()
        if (error) throw error
        matches.push(...data)
        if (data.length < pageSize) break
      }
    }
    return matches
  }

  const path = '/s/' + token
  if (isAnalysis) {
    const { selected, filters, label } = selectTournaments(items, selection)
    if (locked && filterQuery(filters).toString() !== saved) notFound()
    const [scores, { data: { user } }] = await Promise.all([
      loadMatches<Score>(selected, 'tournament_id, result, scores'),
      supabase.auth.admin.getUserById(settings.user_id),
    ])
    const { analysis, tStats } = matchAnalysis(selected, scores)
    const topPartners = includePartners ? luckyPartners(partners(tStats)) : []
    const title = user ? displayName(user) + '님의 경기분석' : '경기분석'
    return (
      <StatsClient {...analysis} label={label} filters={{ ...filters, years: locked ? [] : filters.years }}
        shared={{ title, path, locked, topPartners }} partnerStats={[]} opponentStats={[]} seasonStats={[]} />
    )
  }

  const { visible, filters } = history(items, selection)
  if (locked && filterQuery(filters).toString() !== saved) notFound()
  const [matches, { data: { user } }] = await Promise.all([
    loadMatches<SharedMatch>(visible, 'id, tournament_id, round, result, scores, opponent_team, opponent1, opponent2'),
    supabase.auth.admin.getUserById(settings.user_id),
  ])
  return (
    <main>
      <h1 className="bg-header px-5 pt-4 text-xl font-bold text-white [overflow-wrap:anywhere]">
        {user ? displayName(user) + '님의 대회 기록' : '대회 기록'}
      </h1>
      <HistoryView items={items} params={selection} shared={{ path, locked, matches }} />
    </main>
  )
}

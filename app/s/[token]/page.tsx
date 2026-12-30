import { isShareToken } from '@/lib/shareToken'
import { displayName } from '@/lib/displayName'
import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import HistoryView from '@/components/HistoryView'
import type { SharedMatch } from '@/components/SharedTournament'
import StatsClient from '@/app/stats/StatsClient'
import { matchAnalysis, type Score } from '@/lib/matchAnalysis'
import { luckyPartners, partners } from '@/lib/partners'
import { sharedAnalysis, selectTournaments, filterQuery, history, type HistoryItem, type HistoryParams } from '@/lib/history'

export const metadata = { robots: { index: false, follow: false } }

export default async function SharedPage({
  params, searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<HistoryParams>
}) {
  const { token } = await params
  if (!isShareToken(token)) notFound()
  const supabase = createServiceClient()
  const { data: settings, error: lookupError } = await supabase
    .from('share_links')
    .select('user_id, filters')
    .eq('token', token)
    .gt('expires_at', 'now')
    .maybeSingle()
  if (lookupError) throw lookupError
  if (!settings?.user_id || typeof settings.filters !== 'string') notFound()

  const view = sharedAnalysis(settings.filters)
  const saved = view?.filters ?? settings.filters
  const locked = saved !== ''
  const selection: HistoryParams = locked
    ? Object.fromEntries(new URLSearchParams(saved))
    : await searchParams

  const items: HistoryItem[] = []
  const pageSize = 1000
  while (true) {
    const table = supabase.from('tournaments')
    const query = view?.includePartners
      ? table.select('id, name, date, event, scope, category, placement, venue, partner')
      : view?.tab === '경기분석'
        ? table.select('id, name, date, event, scope, category, placement, venue')
        : table.select('id, name, date, event, scope, category, placement, non_promotion')
    const { data, error } = await query
      .eq('user_id', settings.user_id)
      .order('date', { ascending: view?.tab === '경기분석' })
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
  if (view) {
    const { selected, filters, label } = selectTournaments(items, selection)
    if (locked && filterQuery(filters).toString() !== saved) notFound()
    const [scores, { data: { user } }] = await Promise.all([
      loadMatches<Score>(selected, 'tournament_id, result, scores'),
      supabase.auth.admin.getUserById(settings.user_id),
    ])
    const { analysis, tStats } = matchAnalysis(selected, scores, {
      yearly: !filters.year, includeDetails: view.includeDetails,
    })
    const { tab } = view
    const title = user ? displayName(user) + '님의 ' + tab : tab
    const topPartners = tab === '경기분석' && view.includePartners ? luckyPartners(partners(tStats)) : []
    // Send only the selected tab's display fields, never private tournament URLs or raw matches.
    const rows = tStats.map(({ date, name, scope, event, category, placement, wins, losses, partner }, i) => ({
      id: String(i), date, name, scope, event, category, placement, wins, losses,
      ...(tab === '파트너분석' ? { partner } : {}),
    }))
    const charts = tab === '경기분석' ? analysis : {
      summary: analysis.summary, chartData: [], avgScoreDiff: null, closeMatches: null, eventBreakdown: [], venueStats: [],
    }
    return (
      <StatsClient {...charts} label={label} filters={{ ...filters, years: locked ? [] : filters.years }}
        shared={{ tab, title, path, locked, topPartners }}
        partnerStats={tab === '파트너분석' ? partners(rows) : []}
        opponentStats={[]} seasonStats={tab === '시즌분석' ? rows : []} />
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

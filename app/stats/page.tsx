import { createClient } from '@/lib/supabase/server'
import { matchAnalysis } from '@/lib/matchAnalysis'
import { selectTournaments, type HistoryParams } from '@/lib/history'
import { opponents } from '@/lib/opponents'
import StatsClient from './StatsClient'
import type { Tournament, Match } from '@/types'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: '분석 — Minton Log' }

export default async function StatsPage({ searchParams }: { searchParams: Promise<HistoryParams> }) {
  const supabase = await createClient()
  const all: Tournament[] = []
  const pageSize = 1000
  while (true) {
    const { data, error } = await supabase.from('tournaments').select('*')
      .order('date').order('id').range(all.length, all.length + pageSize - 1)
    if (error) throw error
    all.push(...data)
    if (data.length < pageSize) break
  }
  const { selected: tournaments, filters, label } = selectTournaments(all, await searchParams)

  // Limit URL length and page through all matches for the selected tournaments.
  const matches: Match[] = []
  for (let i = 0; i < tournaments.length; i += 100) {
    const ids = tournaments.slice(i, i + 100).map(t => t.id)
    for (let start = 0; ; start += pageSize) {
      const { data, error } = await supabase.from('matches').select('*')
        .in('tournament_id', ids).order('id').range(start, start + pageSize - 1)
      if (error) throw error
      matches.push(...data)
      if (data.length < pageSize) break
    }
  }

  const { tStats, analysis } = matchAnalysis(tournaments, matches)

  // Partner stats
  const partnerMap: Record<string, { tournaments: number; wins: number; losses: number }> = {}
  for (const t of tStats) {
    if (t.partner) {
      if (!partnerMap[t.partner]) partnerMap[t.partner] = { tournaments: 0, wins: 0, losses: 0 }
      partnerMap[t.partner].tournaments++
      partnerMap[t.partner].wins += t.wins
      partnerMap[t.partner].losses += t.losses
    }
  }
  const partnerStats = Object.entries(partnerMap)
    .map(([partner, s]) => ({
      partner, ...s,
      winRate: (s.wins + s.losses) > 0 ? Math.round((s.wins / (s.wins + s.losses)) * 100) : null,
    }))
    .sort((a, b) => b.tournaments - a.tournaments)

  return (
    <StatsClient
      {...analysis}
      partnerStats={partnerStats}
      filters={filters}
      label={label}
      opponentStats={opponents(tournaments, matches)}
      seasonStats={tStats}
    />
  )
}

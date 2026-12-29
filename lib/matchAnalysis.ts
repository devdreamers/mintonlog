import { podiumStats } from './stats'
import type { HistoryItem } from './history'
import type { Match, Tournament } from '@/types'

export type Score = Pick<Match, 'tournament_id' | 'result' | 'scores'>

// Tournaments must be ordered by date, then id, oldest first.
export function matchAnalysis(tournaments: (HistoryItem & Partial<Pick<Tournament, 'partner'>>)[], matches: Score[]) {
  // Group matches by tournament
  const byTid: Record<string, Score[]> = Object.create(null)
  for (const m of matches) {
    if (!byTid[m.tournament_id]) byTid[m.tournament_id] = []
    byTid[m.tournament_id].push(m)
  }

  // Per-tournament stats
  const tStats = tournaments.map((t) => {
    const ms = byTid[t.id] ?? []
    const wins = ms.filter((m) => m.result === 'win').length
    const losses = ms.filter((m) => m.result === 'loss').length
    return {
      id: t.id, name: t.name, date: t.date, event: t.event, scope: t.scope,
      category: t.category, venue: t.venue, partner: t.partner, placement: t.placement,
      wins, losses, total: ms.length,
      winRate: ms.length > 0 ? Math.round((wins / ms.length) * 100) : null,
    }
  })

  // Summary
  const totalWins = matches.filter((m) => m.result === 'win').length
  const totalLosses = matches.filter((m) => m.result === 'loss').length
  const winRate = matches.length > 0 ? Math.round((totalWins / matches.length) * 100) : 0
  const podium = podiumStats(tournaments.map((t) => t.placement))

  // Avg score diff
  const scored = matches.filter((m) => m.scores?.[0])
  const avgScoreDiff =
    scored.length > 0
      ? +(scored.reduce((s, m) => s + (m.scores[0].us - m.scores[0].them), 0) / scored.length).toFixed(1)
      : null

  // Win rate trend: last 6 tournaments with match data
  const chartData = tStats
    .filter((t) => t.total > 0)
    .slice(-6)
    .map((t) => ({ label: t.date.slice(5).replace('-', '/'), value: t.winRate! }))

  // Event breakdown
  const eventMap: Record<string, number> = Object.create(null)
  for (const t of tournaments) if (t.event) eventMap[t.event] = (eventMap[t.event] || 0) + 1
  const eventBreakdown = Object.entries(eventMap)
    .map(([event, count]) => ({ event, count }))
    .sort((a, b) => b.count - a.count)

  // Venue stats
  const venueMap: Record<string, { wins: number; losses: number }> = Object.create(null)
  for (const m of matches) {
    const t = tournaments.find((t) => t.id === m.tournament_id)
    if (t?.venue) {
      if (!venueMap[t.venue]) venueMap[t.venue] = { wins: 0, losses: 0 }
      if (m.result === 'win') venueMap[t.venue].wins++
      else venueMap[t.venue].losses++
    }
  }
  const venueStats = Object.entries(venueMap)
    .map(([venue, s]) => ({ venue, ...s, total: s.wins + s.losses, winRate: Math.round((s.wins / (s.wins + s.losses)) * 100) }))
    .sort((a, b) => b.winRate - a.winRate || b.total - a.total)

  return {
    tStats,
    analysis: {
      summary: { ...podium, totalMatches: matches.length, totalWins, totalLosses, winRate },
      chartData, avgScoreDiff, eventBreakdown, venueStats: venueStats.slice(0, 3),
    },
  }
}

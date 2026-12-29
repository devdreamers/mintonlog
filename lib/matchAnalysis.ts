import { podiumStats } from './stats'
import type { HistoryItem } from './history'
import type { Match, Tournament } from '@/types'

export type Score = Pick<Match, 'tournament_id' | 'result' | 'scores'>

export const TREND_PAGE_SIZE = 6

// Tournaments must be ordered by date, then id, oldest first.
export function matchAnalysis(
  tournaments: (HistoryItem & Partial<Pick<Tournament, 'partner'>>)[],
  matches: Score[],
  { yearly = false, includeDetails = true, fullTrend = false }: { yearly?: boolean; includeDetails?: boolean; fullTrend?: boolean } = {},
) {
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

  // Each scored match has equal weight, even when it contains multiple games.
  let totalDiff = 0, scored = 0, closeWins = 0, closeLosses = 0
  const years = new Map<string, { diff: number; scored: number; wins: number; total: number }>()
  const trend = []
  for (const t of tStats) {
    let diffSum = 0, count = 0
    for (const { scores, result } of byTid[t.id] ?? []) {
      if (!Array.isArray(scores) || !scores.length || scores.some(g =>
        !g || !Number.isInteger(g.us) || !Number.isInteger(g.them) ||
        g.us < 0 || g.them < 0 || g.us === g.them
      )) continue
      // For one game the result determines the sign, even if scores were entered in reverse.
      // Across several games the losing team can still score more points overall.
      const rawDiff = scores.reduce((sum, g) => sum + g.us - g.them, 0)
      const diff = scores.length === 1 ? Math.abs(rawDiff) * (result === 'win' ? 1 : -1) : rawDiff
      diffSum += diff
      count++
      if (Math.abs(diff) <= 3) {
        if (result === 'win') closeWins++
        else closeLosses++
      }
    }
    totalDiff += diffSum
    scored += count
    if (yearly) {
      const year = t.date.slice(0, 4)
      const stats = years.get(year) ?? { diff: 0, scored: 0, wins: 0, total: 0 }
      stats.diff += diffSum
      stats.scored += count
      stats.wins += t.wins
      stats.total += t.total
      years.set(year, stats)
      continue
    }
    if (!count) continue
    trend.push({
      label: t.date.slice(5).replace('-', '/'), value: +(diffSum / count).toFixed(1),
      winRate: t.winRate!,
      details: includeDetails ? {
        name: t.name, date: t.date, event: t.event, category: t.category, scope: t.scope,
        placement: t.placement, wins: t.wins, losses: t.losses,
      } : null,
    })
  }
  const chartData = yearly
    ? Array.from(years)
      .filter(([, stats]) => stats.scored > 0)
      .map(([label, stats]) => ({
        label, value: +(stats.diff / stats.scored).toFixed(1),
        winRate: Math.round(100 * stats.wins / stats.total), details: null,
      }))
    // Shared links keep their existing disclosure limit.
    : fullTrend ? trend : trend.slice(-TREND_PAGE_SIZE)
  const avgScoreDiff = scored ? +(totalDiff / scored).toFixed(1) : null
  const closeTotal = closeWins + closeLosses
  const closeMatches = {
    wins: closeWins, losses: closeLosses,
    rate: closeTotal ? Math.round(100 * closeWins / closeTotal) : null,
  }

  // Event breakdown
  const eventMap: Record<string, number> = Object.create(null)
  for (const t of tournaments) if (t.event) eventMap[t.event] = (eventMap[t.event] || 0) + 1
  const eventBreakdown = Object.entries(eventMap)
    .map(([event, count]) => ({ event, count }))
    .sort((a, b) => b.count - a.count)

  // Count each tournament once, regardless of the number of matches.
  const venueMap = new Map<string, { appearances: number; wins: number; losses: number }>()
  for (const t of tStats) {
    const venue = t.venue?.trim()
    if (!venue) continue
    const stats = venueMap.get(venue) ?? { appearances: 0, wins: 0, losses: 0 }
    stats.appearances++
    stats.wins += t.wins
    stats.losses += t.losses
    venueMap.set(venue, stats)
  }
  const venueStats = Array.from(venueMap, ([venue, stats]) => ({
    venue, ...stats, total: stats.wins + stats.losses,
  }))
    .filter(v => v.appearances >= 2 && v.total > 0)
    .sort((a, b) => b.wins * a.total - a.wins * b.total || b.appearances - a.appearances)
    .slice(0, 3)
    .map(v => ({ ...v, winRate: Math.round(100 * v.wins / v.total) }))

  return {
    tStats,
    analysis: {
      summary: { ...podium, totalMatches: matches.length, totalWins, totalLosses, winRate },
      chartData, avgScoreDiff, closeMatches, eventBreakdown, venueStats,
    },
  }
}

import { computeStats } from './stats'
import type { Tournament } from '@/types'

export type PartnerEntry = Pick<Tournament, 'id' | 'date' | 'name' | 'event' | 'scope' | 'category' | 'placement'> & {
  partner?: string | null
  wins: number
  losses: number
}

export function partners(entries: PartnerEntry[]) {
  const groups = new Map<string, PartnerEntry[]>()
  for (const entry of entries) {
    const name = entry.partner?.trim()
    if (!name) continue
    const rows = groups.get(name) ?? []
    rows.push(entry)
    groups.set(name, rows)
  }

  return Array.from(groups, ([partner, rows]) => {
    rows.sort((a, b) => b.date.localeCompare(a.date))
    const wins = rows.reduce((sum, t) => sum + t.wins, 0)
    const losses = rows.reduce((sum, t) => sum + t.losses, 0)
    const medals = computeStats(rows.map(t => t.placement))
    const count = medals.gold + medals.silver + medals.bronze
    return {
      partner, rows, wins, losses, medals, count,
      podiumRate: Math.round(100 * count / rows.length),
      winRate: wins + losses ? Math.round(100 * wins / (wins + losses)) : null,
    }
  }).sort((a, b) => b.rows.length - a.rows.length || b.rows[0].date.localeCompare(a.rows[0].date))
}

export type PartnerStats = ReturnType<typeof partners>

export function luckyPartners(stats: PartnerStats) {
  return stats.filter(p => p.rows.length >= 2 && p.count > 0)
    .sort((a, b) => b.count * a.rows.length - a.count * b.rows.length ||
      b.rows.length - a.rows.length || b.rows[0].date.localeCompare(a.rows[0].date))
    .slice(0, 3)
    .map(({ partner, rows, count, podiumRate }) => ({ partner, total: rows.length, count, podiumRate }))
}

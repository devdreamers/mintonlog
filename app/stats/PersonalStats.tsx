'use client'

import { useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { selectTournaments } from '@/lib/history'
import { matchAnalysis } from '@/lib/matchAnalysis'
import { opponents } from '@/lib/opponents'
import { partners } from '@/lib/partners'
import type { Tournament, Match } from '@/types'
import StatsClient from './StatsClient'

export type StatsTournament = Omit<Tournament, 'created_at' | 'screenshot_url'>
export type StatsMatch = Omit<Match, 'created_at'>

export default function PersonalStats({ tournaments, matches }: {
  tournaments: StatsTournament[]
  matches: StatsMatch[]
}) {
  const allOpponents = useMemo(() => opponents(tournaments, matches), [tournaments, matches])
  const params = useSearchParams()
  const { selected, filters, label } = selectTournaments(tournaments, Object.fromEntries(params))
  const ids = new Set(selected.map(t => t.id))
  const games = matches.filter(m => ids.has(m.tournament_id))
  const { tStats, analysis } = matchAnalysis(selected, games, { yearly: !filters.year, fullTrend: true })

  return (
    <StatsClient {...analysis} localFilters filters={filters} label={label}
      partnerStats={partners(tStats)} opponentStats={allOpponents} rankingIds={ids} seasonStats={tStats} />
  )
}

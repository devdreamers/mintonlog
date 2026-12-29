import { createClient } from '@/lib/supabase/server'
import { allRows } from '@/lib/allRows'
import PersonalStats, { type StatsTournament, type StatsMatch } from './PersonalStats'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: '분석 — Minton Log' }

export default async function StatsPage() {
  const supabase = await createClient()
  // Both queries run as the signed-in user under the owner policies in migration 004.
  const [tournaments, matches] = await Promise.all([
    allRows<StatsTournament>((from, to) => supabase.from('tournaments')
      .select('id,name,date,event,scope,category,placement,venue,partner')
      .order('date').order('id').range(from, to)),
    allRows<StatsMatch>((from, to) => supabase.from('matches')
      .select('id,tournament_id,round,result,scores,opponent1,opponent2,opponent_team')
      .order('id').range(from, to)),
  ])
  return <PersonalStats tournaments={tournaments} matches={matches} />
}

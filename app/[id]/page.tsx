import { cache } from 'react'
import { currentUser } from '@/lib/currentUser'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import TournamentSection from './TournamentSection'
import MatchSection from './MatchSection'
import PartnerShareButton from '@/components/PartnerShareButton'
import type { Tournament, Match } from '@/types'
import type { Metadata } from 'next'

interface Props {
  params: Promise<{ id: string }>
}

const tournamentById = cache(async (id: string) => {
  const supabase = await createClient()
  return supabase.from('tournaments').select('*').eq('id', id).single()
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const { data } = await tournamentById(id)
  return { title: data?.name ? `${data.name} — Minton Log` : 'Minton Log' }
}

export default async function TournamentDetailPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  const [tournamentRes, matchesRes, user] = await Promise.all([
    tournamentById(id),
    supabase
      .from('matches')
      .select('*')
      .eq('tournament_id', id)
      .order('created_at', { ascending: true }),
    currentUser(),
  ])

  if (tournamentRes.error || !tournamentRes.data) notFound()

  const tournament = tournamentRes.data as Tournament
  const matches = (matchesRes.data ?? []) as Match[]
  const isLoggedIn = !!user

  return (
    <main className="mx-auto max-w-lg px-5 pb-24 pt-4">
      {/* Tournament info */}
      <TournamentSection tournament={tournament} isLoggedIn={isLoggedIn} />

      {/* Original screenshot */}
      {tournament.screenshot_url && (
        <div className="mb-5 overflow-hidden rounded-2xl bg-surface shadow-sm">
          <p className="px-4 pt-3 text-xs font-semibold uppercase tracking-wider text-caption">
            원본 스크린샷
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={tournament.screenshot_url}
            alt="대회 결과 스크린샷"
            className="mt-2 w-full object-contain"
          />
        </div>
      )}

      {/* Partner share */}
      {isLoggedIn && matches.length > 0 && (
        <div className="mb-4 flex justify-end">
          <PartnerShareButton tournament={tournament} matches={matches} />
        </div>
      )}

      {/* Match timeline */}
      <MatchSection
        initialMatches={matches}
        tournamentId={tournament.id}
        isLoggedIn={isLoggedIn}
      />
    </main>
  )
}

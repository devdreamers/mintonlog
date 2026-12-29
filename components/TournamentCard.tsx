// components/TournamentCard.tsx
import Link from 'next/link'
import MedalBadge from './MedalBadge'
import type { Tournament } from '@/types'

interface Props {
  tournament: Tournament
}

function placementColor(placement: string): string {
  if (placement === '1위' || placement === '우승') return 'text-amber-500 font-bold'
  if (placement === '2위' || placement === '준우승') return 'text-gray-500 font-bold'
  if (placement === '3위' || placement === '공동3위') return 'text-orange-500 font-bold'
  return 'text-violet-600 font-bold'
}

export default function TournamentCard({ tournament }: Props) {
  const meta = [tournament.date, tournament.event, tournament.category, tournament.venue]
    .filter(Boolean)
    .join(' · ')

  return (
    <Link href={`/${tournament.id}`} aria-label={[tournament.scope, tournament.name].filter(Boolean).join(' ')}>
      <div className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-sm hover:shadow-md transition-shadow">
        <MedalBadge placement={tournament.placement} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {tournament.scope && (
              <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                tournament.scope === '전국' ? 'bg-violet-100 text-violet-700' : 'bg-teal-50 text-teal-700'
              }`}>
                {tournament.scope}
              </span>
            )}
            <p className="truncate font-semibold text-gray-900">{tournament.name}</p>
          </div>
          <p className="truncate text-xs text-gray-500">{meta}</p>
        </div>
        <span className={`shrink-0 text-sm ${placementColor(tournament.placement)}`}>
          {tournament.placement}
        </span>
      </div>
    </Link>
  )
}

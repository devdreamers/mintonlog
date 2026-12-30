// components/TournamentCard.tsx
import RecordLink from '@/components/RecordLink'
import { NonPromotionBadge } from './NonPromotion'
import MedalBadge from './MedalBadge'
import type { HistoryItem } from '@/lib/history'

interface Props {
  tournament: HistoryItem
  readOnly?: boolean
}

function placementColor(placement: string): string {
  if (placement === '1위' || placement === '우승') return 'text-gold font-bold'
  if (placement === '2위' || placement === '준우승') return 'text-muted font-bold'
  if (placement === '3위' || placement === '공동3위') return 'text-bronze font-bold'
  return 'text-accent font-bold'
}

export default function TournamentCard({ tournament, readOnly }: Props) {
  const meta = [tournament.date, tournament.event, tournament.category, !readOnly && tournament.venue]
    .filter(Boolean)
    .join(' · ')

  const card = (
    <div className={`flex items-center gap-3 rounded-xl bg-surface p-4 ${readOnly ? '' : 'shadow-sm hover:shadow-md transition-shadow'}`}>
      <MedalBadge placement={tournament.placement} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {tournament.scope && (
            <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
              tournament.scope === '전국' ? 'bg-accent-badge text-accent-strong' : 'bg-regional-panel text-regional'
            }`}>
              {tournament.scope}
            </span>
          )}
          <p className="truncate font-semibold text-heading">{tournament.name}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {tournament.non_promotion && <NonPromotionBadge />}
          <p className="truncate text-xs text-muted">{meta}</p>
        </div>
      </div>
      <span className={`shrink-0 text-sm ${placementColor(tournament.placement)}`}>
        {tournament.placement}
      </span>
    </div>
  )
  if (readOnly) return card
  return (
    <RecordLink prefetch={false} href={`/${tournament.id}`} aria-label={[tournament.scope, tournament.name, tournament.non_promotion && '미승급'].filter(Boolean).join(' ')}>
      {card}
    </RecordLink>
  )
}

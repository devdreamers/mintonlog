'use client'

import ShareButton from './ShareButton'
import { encodeImportPayload } from '@/lib/import'
import type { Tournament, Match } from '@/types'

interface Props {
  tournament: Tournament
  matches: Match[]
}

export default function PartnerShareButton({ tournament, matches }: Props) {
  const payload = {
    scope: tournament.scope,
    ...(tournament.non_promotion ? { non_promotion: true } : {}),
    n: tournament.name,
    d: tournament.date,
    e: tournament.event,
    c: tournament.category ?? '',
    p: tournament.placement,
    v: tournament.venue ?? '',
    m: matches.map((m) => ({
      r: m.round,
      re: m.result,
      s: m.scores,
      ...(m.opponent_team ? { ot: m.opponent_team } : {}),
      ...(m.opponent1 ? { o1: m.opponent1 } : {}),
      ...(m.opponent2 ? { o2: m.opponent2 } : {}),
    })),
  }
  return <ShareButton importData={encodeImportPayload(payload)} />
}

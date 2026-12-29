import type { Match, ParsedMatch } from '@/types'

export function matchFields(m: ParsedMatch): Omit<Match, 'id' | 'tournament_id' | 'created_at'> {
  return {
    round: m.round.trim(),
    opponent_team: m.opponent_team?.trim() || null,
    opponent1: m.opponent1?.trim() || null,
    opponent2: m.opponent2?.trim() || null,
    result: m.result === 'loss' ? 'loss' : 'win',
    scores: m.score_us != null && m.score_them != null
      ? [{ game: 1, us: m.score_us, them: m.score_them }]
      : [],
  }
}

// types/index.ts
export type TournamentScope = '전국' | '지역'

export interface Tournament {
  scope: TournamentScope | null
  id: string
  created_at: string
  name: string
  date: string          // 'YYYY-MM-DD'
  event: string         // '남복' | '여복' | '혼복' | '남단' | '여단'
  category: string      // '30D', '2030BC' 등 나이대+급수
  placement: string     // '1위', '8강' 등
  venue: string | null
  partner: string | null
  non_promotion?: boolean
  team_name?: string | null
  screenshot_url: string
}

export interface Match {
  id: string
  tournament_id: string
  round: string         // '8강', '준결승', '결승' 등
  opponent_team: string | null
  opponent1: string | null
  opponent2: string | null
  result: 'win' | 'loss'
  // Supabase returns JSONB as unknown at runtime — always cast: `data as Match[]`
  scores: ScoreGame[]
  created_at: string
}

export interface ScoreGame {
  game: number
  us: number
  them: number
}

export interface ParsedMatch {
  opponent_team?: string | null
  round: string
  result: 'win' | 'loss'
  opponent1: string
  opponent2: string
  score_us: number | null
  score_them: number | null
}

export interface ParseResult {
  non_promotion?: boolean
  team_name?: string | null
  scope?: TournamentScope | null
  name: string | null
  date: string | null
  event: string | null
  category: string | null
  placement: string | null
  partner: string | null
  matches: ParsedMatch[]
  confidence: {
    name: number
    date: number
    event: number
    category: number
    placement: number
    partner: number
  }
}

export interface Stats {
  gold: number
  silver: number
  bronze: number
  total: number
}

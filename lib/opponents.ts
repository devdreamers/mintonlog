import type { Tournament, Match } from '@/types'

type Encounter = Pick<Match, 'id' | 'round' | 'result' | 'scores'> & {
  date: string
  tournament: string
  tournamentId: string
  players: string[]
  teamName: string | undefined
}

export interface Opponent {
  key: string
  name: string
  team: boolean
  wins: number
  losses: number
  winRate: number
  lastDate: string
  games: Encounter[]
}

export function opponents(tournaments: Pick<Tournament, 'id' | 'date' | 'name'>[], matches: Omit<Match, 'created_at'>[]): Opponent[] {
  const byId = new Map(tournaments.map(t => [t.id, t]))
  const groups = new Map<string, { name: string; team: boolean; games: Encounter[] }>()
  for (const m of matches) {
    const t = byId.get(m.tournament_id)
    if (!t) continue
    const names = new Set([m.opponent1, m.opponent2].map(n => n?.trim() ?? '').filter(Boolean))
    const players = [...names]
    const teamName = m.opponent_team?.trim()
    const game = {
      id: m.id, date: t.date, tournament: t.name, tournamentId: t.id,
      round: m.round, result: m.result, scores: m.scores ?? [], players, teamName,
    }
    function add(name: string, team: boolean) {
      const key = (team ? 'team:' : 'player:') + name
      const group = groups.get(key) ?? { name, team, games: [] as Encounter[] }
      group.games.push(game)
      groups.set(key, group)
    }
    for (const name of players) add(name, false)
    if (teamName) add(teamName, true)
  }
  return Array.from(groups, ([key, group]) => {
    const games = group.games.sort((a, b) => b.date.localeCompare(a.date))
    return { key, ...group, ...summary(games) }
  })
}

function summary(games: Encounter[]) {
  const wins = games.filter(g => g.result === 'win').length
  return {
    games, wins, losses: games.length - wins,
    winRate: Math.round(100 * wins / games.length), lastDate: games[0].date,
  }
}

function recent(a: Opponent, b: Opponent) {
  return b.lastDate.localeCompare(a.lastDate) || b.games.length - a.games.length ||
    a.key.localeCompare(b.key, 'ko')
}

export function rankings(data: Opponent[], tournamentIds?: ReadonlySet<string>) {
  // Keep the existing player-first rankings. Only unnamed matches rank by team.
  const all = data.flatMap(o => {
    const games = o.games.filter(g =>
      (!tournamentIds || tournamentIds.has(g.tournamentId)) && (!o.team || !g.players.length)
    )
    if (!games.length) return []
    return [games.length === o.games.length ? o : { ...o, ...summary(games) }]
  })
  const repeat = all.filter(o => o.games.length >= 2)
  return {
    frequent: [...all].sort((a, b) => b.games.length - a.games.length || recent(a, b)).slice(0, 5),
    nemesis: repeat.filter(o => o.wins < o.losses).sort(recent).slice(0, 5),
  }
}

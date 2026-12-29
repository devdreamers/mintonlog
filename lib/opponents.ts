import type { Tournament, Match } from '@/types'

type Encounter = Pick<Match, 'id' | 'round' | 'result' | 'scores'> & {
  date: string
  tournament: string
  tournamentId: string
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

export function opponents(tournaments: Tournament[], matches: Match[]): Opponent[] {
  const byId = new Map(tournaments.map(t => [t.id, t]))
  const groups = new Map<string, { name: string; team: boolean; games: Encounter[] }>()
  for (const m of matches) {
    const t = byId.get(m.tournament_id)
    if (!t) continue
    const names = new Set([m.opponent1, m.opponent2].map(n => n?.trim() ?? '').filter(Boolean))
    const team = names.size === 0
    if (team && m.opponent_team?.trim()) names.add(m.opponent_team.trim())
    for (const name of names) {
      const key = (team ? 'team:' : 'player:') + name
      const group = groups.get(key) ?? { name, team, games: [] as Encounter[] }
      group.games.push({
        id: m.id, date: t.date, tournament: t.name, tournamentId: t.id,
        round: m.round, result: m.result, scores: m.scores ?? [],
      })
      groups.set(key, group)
    }
  }
  return Array.from(groups, ([key, group]) => {
    const games = group.games.sort((a, b) => b.date.localeCompare(a.date))
    const wins = games.filter(g => g.result === 'win').length
    return {
      key, ...group, wins, losses: games.length - wins,
      winRate: Math.round(100 * wins / games.length), lastDate: games[0].date,
    }
  })
}

function recent(a: Opponent, b: Opponent) {
  return b.lastDate.localeCompare(a.lastDate) || b.games.length - a.games.length ||
    a.key.localeCompare(b.key, 'ko')
}

export function rankings(all: Opponent[]) {
  const repeat = all.filter(o => o.games.length >= 2)
  const distance = (o: Opponent) => Math.abs(o.wins / o.games.length - 0.5)
  return {
    frequent: [...all].sort((a, b) => b.games.length - a.games.length || recent(a, b)).slice(0, 5),
    nemesis: repeat.filter(o => o.wins < o.losses).sort(recent).slice(0, 5),
    strong: repeat.filter(o => o.wins > o.losses).sort(recent).slice(0, 5),
    rivals: all.filter(o => o.games.length >= 3)
      .sort((a, b) => distance(a) - distance(b) || recent(a, b)).slice(0, 5),
  }
}

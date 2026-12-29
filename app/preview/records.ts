import type { StatsTournament, StatsMatch } from '../stats/PersonalStats'
import type { ParsedMatch, ParseResult } from '@/types'

export const storageKey = 'mintonlog.preview.records.v1'
export type Entry = StatsTournament & { matches: ParsedMatch[] }

export function readRecords(raw: string, order: 'history' | 'analysis' = 'history'): Entry[] {
  const records: Entry[] = JSON.parse(raw)
  if (!Array.isArray(records) || records.some(row => !row.id || !row.date || !Array.isArray(row.matches))) {
    throw new Error('Invalid preview data')
  }
  return records.sort((a, b) => {
    const dates = order === 'analysis' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
    return dates || a.id.localeCompare(b.id)
  })
}

export function saveRecord(data: FormData, id?: string) {
  const records = readRecords(localStorage.getItem(storageKey) ?? '[]')
  if (id && !records.some(row => row.id === id)) throw new Error('삭제된 기록이에요. 목록으로 돌아가 주세요.')
  const field = (key: string) => String(data.get(key) ?? '').trim()
  const scope = field('scope')
  const row: Entry = {
    id: id ?? crypto.randomUUID(),
    name: field('name'), date: field('date'), event: field('event'),
    scope: scope === '전국' || scope === '지역' ? scope : null,
    category: field('category'), placement: field('placement'),
    partner: field('partner') || null, venue: field('venue') || null,
    matches: JSON.parse(field('matches_json') || '[]'),
  }
  if (!row.name || !row.date || !row.event || !row.placement) throw new Error('대회명, 날짜, 종목, 결과를 입력해 주세요.')
  if (row.matches.some(game => !game.round.trim())) throw new Error('각 경기의 라운드를 입력해 주세요.')
  localStorage.setItem(storageKey, JSON.stringify([row, ...records.filter(item => item.id !== row.id)]))
}

export function formValues(record?: Entry): ParseResult {
  return {
    name: null, date: null, event: null, category: null, placement: null, partner: null, matches: [],
    ...record,
    confidence: { name: 0, date: 0, event: 0, category: 0, placement: 0, partner: 0 },
  }
}

export function games(record: Entry): StatsMatch[] {
  return record.matches.map((game, i) => ({
    id: record.id + '-' + i, tournament_id: record.id, round: game.round.trim(),
    opponent1: game.opponent1.trim() || null, opponent2: game.opponent2.trim() || null,
    opponent_team: null, result: game.result,
    scores: game.score_us != null && game.score_them != null
      ? [{ game: 1, us: game.score_us, them: game.score_them }] : [],
  }))
}

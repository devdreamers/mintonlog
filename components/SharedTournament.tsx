import TournamentCard from './TournamentCard'
import type { HistoryItem } from '@/lib/history'
import type { Match } from '@/types'

export type SharedMatch = Pick<Match, 'id' | 'tournament_id' | 'round' | 'result' | 'scores' | 'opponent_team' | 'opponent1' | 'opponent2'>

export default function SharedTournament({ tournament, matches }: {
  tournament: HistoryItem
  matches: SharedMatch[]
}) {
  const wins = matches.filter(m => m.result === 'win').length
  return (
    <details className="group rounded-xl bg-surface shadow-sm">
      <summary className="cursor-pointer list-none rounded-xl [&::-webkit-details-marker]:hidden">
        <TournamentCard tournament={tournament} readOnly />
        <div className="flex items-center justify-between gap-2 px-4 pb-3 text-xs">
          <span className="text-muted">
            {matches.length ? `${matches.length}경기 · ${wins}승 ${matches.length - wins}패` : '경기 기록 없음'}
          </span>
          <span className="text-accent">경기 정보 <span aria-hidden className="inline-block group-open:rotate-180">⌄</span></span>
        </div>
      </summary>
      <div className="divide-y divide-divider border-t border-divider">
        {!matches.length && <p className="p-4 text-sm text-muted">등록된 경기가 없어요.</p>}
        {matches.map(m => {
          const opponents = [m.opponent_team, m.opponent1, m.opponent2].filter(Boolean).join(' · ')
          return (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <span className={m.result === 'win' ? 'font-bold text-success' : 'font-bold text-error'}>
                {m.result === 'win' ? '승' : '패'}
              </span>
              <div className="min-w-0 flex-1 break-words">
                <p className="font-medium text-body">{m.round || '라운드 미지정'}</p>
                {opponents && <p className="mt-0.5 text-xs text-muted">vs {opponents}</p>}
              </div>
              <div className="flex max-w-[40%] flex-wrap justify-end gap-x-2 font-semibold tabular-nums text-strong">
                {m.scores?.map((s, i) => <span key={i} className="whitespace-nowrap">{s.us}–{s.them}</span>)}
              </div>
            </div>
          )
        })}
      </div>
    </details>
  )
}

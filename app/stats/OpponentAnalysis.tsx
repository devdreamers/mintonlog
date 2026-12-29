import RecordLink from '@/components/RecordLink'
import { useMemo, useState } from 'react'
import { rankings, type Opponent } from '@/lib/opponents'

function Records({ rows, ranked = false }: { rows: Opponent[]; ranked?: boolean }) {
  return (
    <div className="mt-3 space-y-2">
      {rows.map((o, i) => (
        <details key={o.key} className="group rounded-xl bg-inset">
          <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-sm">
            {ranked && <span className="text-xs font-semibold text-muted">{i + 1}</span>}
            <div className="min-w-0 flex-1">
              <p className="break-all font-semibold text-strong">{o.team && '팀 · '}{o.name}</p>
              <p className="mt-1 text-xs text-muted">최근 {o.lastDate}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-bold text-accent">{o.winRate}%</p>
              <p className="mt-1 text-xs text-secondary">{o.games.length}경기 · {o.wins}승 {o.losses}패</p>
            </div>
            <span aria-hidden className="text-muted group-open:rotate-180">⌄</span>
          </summary>
          {o.games.map(g => (
            <RecordLink prefetch={false} href={'/' + g.tournamentId} key={g.id}
              className="block break-words border-t border-line p-3 text-xs text-secondary hover:bg-accent-panel">
              <p>{g.date} · {g.tournament}</p>
              {o.team ? (
                g.players.length > 0 && <p className="mt-1">{g.players.join(' · ')}</p>
              ) : g.teamName && <p className="mt-1">{g.teamName}</p>}
              <p className="mt-1">{g.round} · <b className={g.result === 'win' ? 'text-accent-strong' : 'text-error'}>
                {g.result === 'win' ? '승' : '패'}
              </b> {g.scores.map(s => s.us + '–' + s.them).join(' / ')}</p>
            </RecordLink>
          ))}
        </details>
      ))}
    </div>
  )
}

export default function OpponentAnalysis({ data, rankingIds }: { data: Opponent[]; rankingIds?: ReadonlySet<string> }) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const results = !term ? [] : data.filter(o => o.name.toLowerCase().includes(term))
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate))
  const ranks = useMemo(() => rankings(data, rankingIds), [data, rankingIds])
  const sections = [
    { title: '최다 대결 상대', hint: '대결 횟수순 · 동률이면 최근 대결순', rows: ranks.frequent },
    { title: '나의 천적', hint: '2경기 이상 · 내 승률 50% 미만 · 최근 대결순', rows: ranks.nemesis },
  ]
  if (!data.length) return <p className="py-6 text-center text-sm text-muted">아직 상대 기록이 없어요.</p>
  return (
    <>
      <section className="rounded-2xl bg-surface p-4 shadow-sm">
        <input type="search" aria-label="상대 검색" placeholder="상대 이름 또는 팀명 검색"
          value={query} onChange={e => setQuery(e.target.value)}
          className="w-full rounded-xl border border-line px-3 py-2 focus:outline-violet-500" />
        <p className="mt-2 text-xs text-muted">연도·종목·구분에 관계없이 전체 경기에서 검색해요.</p>
        {term && <>
          <p role="status" className="mt-3 text-sm font-semibold">검색 결과 {results.length}건</p>
          <Records rows={results} />
        </>}
      </section>
      {!term && sections.map(({ title, hint, rows }) => (
        <section key={title} className="rounded-2xl bg-surface p-4 shadow-sm">
          <h2 className="font-semibold text-strong">{title} <span className="text-xs text-accent">TOP 5</span></h2>
          <p className="mt-1 text-xs text-muted">{hint}</p>
          {rows.length ? <Records rows={rows} ranked /> :
            <p className="mt-4 text-sm text-muted">아직 조건에 맞는 상대가 없어요.</p>}
        </section>
      ))}
    </>
  )
}
